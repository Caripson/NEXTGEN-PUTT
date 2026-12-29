/// <reference types="@webgpu/types" />
import { flightKernel } from './kernel'
import { capacity, particleSeeds, stride, type Stream } from './runtime'

/** One compute dispatch, one small asynchronous copy. Double buffering
 * means a driver that still owns both readbacks only skips a compute
 * sample. No queue.wait or readPixels in the render loop. */
export async function connect(
  hardwareOnly: boolean,
  onLose: () => void,
): Promise<Stream | 'unavailable' | 'software'> {
  const adapter = await navigator.gpu?.requestAdapter()
  if (!adapter) return 'unavailable'
  if (
    hardwareOnly &&
    (adapter.info?.isFallbackAdapter ||
      (adapter as GPUAdapter & { isFallbackAdapter?: boolean }).isFallbackAdapter)
  )
    return 'software'
  const device = await adapter.requestDevice({ label: 'NEXTGEN PUTT · Atmosphere' })
  let closed = false
  const buffers: GPUBuffer[] = []
  const destroy = () => {
    if (closed) return
    closed = true
    for (const b of buffers) b.destroy()
    device.destroy()
  }
  const lost = () => {
    if (!closed) {
      destroy()
      onLose()
    }
  }
  device.lost.then(lost, lost)
  device.addEventListener('uncapturederror', lost)
  try {
    const shader = device.createShaderModule({
      label: 'Wind, droplet and eddy transport',
      code: flightKernel,
    })
    const pipeline = await device.createComputePipelineAsync({
      label: 'Atmospheric particles',
      layout: 'auto',
      compute: { module: shader, entryPoint: 'advance' },
    })
    const buffer = (label: string, size: number, usage: GPUBufferUsageFlags) => {
      const b = device.createBuffer({ label, size, usage })
      buffers.push(b)
      return b
    }
    const bytes = capacity * stride * 4
    const p = GPUBufferUsage
    const settings = buffer('Wind', 32, p.UNIFORM | p.COPY_DST)
    const seeds = buffer('Seeds', capacity * 16, p.STORAGE | p.COPY_DST)
    const result = buffer('Flight', bytes, p.STORAGE | p.COPY_SRC)
    const slots = [0, 1].map((i) => ({
      b: buffer('Transfer ' + i, bytes, p.COPY_DST | p.MAP_READ),
      busy: false,
    }))
    device.queue.writeBuffer(seeds, 0, particleSeeds(capacity))
    const group = device.createBindGroup({
      layout: pipeline.getBindGroupLayout(0),
      entries: [settings, seeds, result].map((buffer, binding) => ({ binding, resource: { buffer } })),
    })
    const args = new Float32Array(8)
    const stream: Stream = {
      destroy,
      send(frame, read) {
        if (closed) return false
        const slot = slots.find((q) => !q.busy)
        if (!slot) return false
        const { count, seconds, mode, meanX, meanZ, windX, windZ } = frame
        const size = count * stride * 4
        slot.busy = true
        args.set([seconds, mode, count, Math.hypot(windX, windZ), meanX, meanZ, windX, windZ])
        device.queue.writeBuffer(settings, 0, args)
        const commands = device.createCommandEncoder()
        const pass = commands.beginComputePass()
        pass.setPipeline(pipeline)
        pass.setBindGroup(0, group)
        pass.dispatchWorkgroups(Math.ceil(count / 64))
        pass.end()
        commands.copyBufferToBuffer(result, 0, slot.b, 0, size)
        device.queue.submit([commands.finish()])
        void slot.b
          .mapAsync(GPUMapMode.READ, 0, size)
          .then(() => {
            if (closed) return
            try {
              read(new Float32Array(slot.b.getMappedRange(0, size)))
            } finally {
              if (!closed) slot.b.unmap()
              slot.busy = false
            }
          })
          .catch(lost)
        return true
      },
    }
    return stream
  } catch (error) {
    destroy()
    throw error
  }
}
