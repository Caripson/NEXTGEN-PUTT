/** NEXTGEN PUTT · Venue palettes for light in the air, spill on the
 * playing surface and the short wake. Shared across film and live play. */
import * as T from 'three'
import type { Place } from '../../course/model'

export const bursts = { chrysanthemum: 0, willow: 1, wheel: 2, palm: 3, fan: 4, flower: 5, crystal: 6 }
type Burst = keyof typeof bursts
function display(
  trail: string,
  side: string,
  other: string,
  crown: string,
  shapes: [Burst, Burst, Burst],
  spread: number,
  lift: number,
) {
  return {
    wake: new T.Color(trail),
    spread,
    lift,
    // Side shells, final shell, then hot cores of all three.
    lights: [side, other, crown, '#fff1c1'].map((hex) => new T.Color(hex)),
    form: new T.Vector3(...shapes.map((s) => bursts[s])),
  }
}
export const shows: Record<Place, ReturnType<typeof display>> = {
  tylosand: display(
    '#b1e6ff',
    '#789fff',
    '#fff6bd',
    '#ebbb58',
    ['fan', 'fan', 'chrysanthemum'],
    0.91,
    0.61,
  ),
  stockholm: display(
    '#9cdeef',
    '#499cff',
    '#ffb33f',
    '#70ceff',
    ['wheel', 'willow', 'wheel'],
    0.89,
    0.76,
  ),
  vik: display('#c5ffff', '#8cf9ff', '#629eff', '#dbf4ff', ['fan', 'crystal', 'willow'], 1.34, 0.97),
  kinderdijk: display('#b2ecf6', '#ff8449', '#fff1ad', '#ff6f35', ['fan', 'fan', 'wheel'], 1, 0.92),
  madeira: display(
    '#ffb794',
    '#ff3c87',
    '#ffac54',
    '#ef4375',
    ['chrysanthemum', 'fan', 'flower'],
    1.09,
    1.22,
  ),
  wadi: display('#ffc980', '#e65822', '#fac45c', '#ff8433', ['fan', 'willow', 'fan'], 1.27, 0.65),
  kyoto: display(
    '#ffc1d9',
    '#ff94c9',
    '#d456af',
    '#ff8a9e',
    ['flower', 'flower', 'chrysanthemum'],
    1.14,
    1.25,
  ),
  singapore: display(
    '#98defe',
    '#37e7e2',
    '#f85ded',
    '#a78bff',
    ['palm', 'wheel', 'crystal'],
    0.77,
    0.89,
  ),
  krabi: display('#a6ecff', '#37ecf7', '#ff5469', '#ffad35', ['chrysanthemum', 'wheel', 'palm'], 1, 1),
  bagan: display(
    '#ffdd94',
    '#ffe179',
    '#ff5e39',
    '#ffa440',
    ['willow', 'willow', 'willow'],
    1.17,
    1.23,
  ),
  waitomo: display(
    '#6bf9ff',
    '#28c9ff',
    '#558fff',
    '#63ffe8',
    ['crystal', 'crystal', 'wheel'],
    0.81,
    1.13,
  ),
  bled: display('#ffe091', '#b54028', '#ff9c26', '#ffce46', ['fan', 'flower', 'willow'], 1.19, 0.84),
  lofoten: display(
    '#95e3ff',
    '#4effae',
    '#9a86ff',
    '#80efff',
    ['willow', 'willow', 'crystal'],
    1.33,
    1.21,
  ),
  tokyo: display('#ecadff', '#27bdf9', '#fc3784', '#ed55f9', ['wheel', 'wheel', 'wheel'], 0.78, 0.65),
  giza: display(
    '#ffdb93',
    '#32e4eb',
    '#e99836',
    '#ffce45',
    ['palm', 'palm', 'chrysanthemum'],
    1.1,
    0.61,
  ),
  cenote: display('#8ef1db', '#4dbbff', '#99ee4e', '#43f4b4', ['flower', 'palm', 'willow'], 0.95, 1.41),
  highlands: display(
    '#dfc7fe',
    '#959eee',
    '#ef809d',
    '#bd90ff',
    ['crystal', 'flower', 'fan'],
    1.29,
    0.82,
  ),
  rio: display('#fff091', '#44e58c', '#48a2ff', '#ffdb44', ['palm', 'flower', 'palm'], 1.04, 1.34),
}
export type Display = (typeof shows)[Place]

/** Change only the star velocity at birth. Every delayed tail sample
 * then traces exactly the same ballistic arc with drag and gravity. */
export const burstVelocity = `
  if(birth.y>.5 && ink.z>.0) {
    float form=birth.x<-.5?formation.x:birth.x>.5?formation.y:formation.z;
    float a=ink.y;
    float power=ink.z;
    float u=clamp((origin.y-.49)/power,-1.,1.);
    float cx=cos(a),sy=sin(a);
    if(form==1.) {
      // A hanging willow with longer and faster descending streamers.
      origin=power*vec3(cx*(.93-.21*abs(u)),.31+.46*u,sy*.77);
      origin.y+=.67;
      gravity*=1.83;
      drag*=.81;
    }else if(form==2.) {
      // A hoop, angled differently at each launch.
      float tilt=birth.x*.639+.25;
      origin=power*vec3(cx,sy*cos(tilt),sy*sin(tilt)+u*.071);
      origin.y+=.46;
      gravity*=.71;
    }else if(form==3.) {
      float lane=floor(1.59*a+.5)*.628319;
      float spread=.538+.476*u;
      origin=power*vec3(cos(lane)*spread,.69-.48*u,sin(lane)*spread*.79);
      gravity*=1.69;
      drag*=.862;
    }else if(form==4.) {
      float theta=(floor(6.*u+.5)/6.)*1.263+.178*birth.x;
      origin=power*vec3(sin(theta)*1.13,cos(theta),.303*sy);
      gravity*=1.24;
    }else if(form==5.) {
      float petal=.741+.298*cos(a*5.-1.57);
      origin=power*vec3(cx*petal,sy*petal,.35*u);
      origin.y+=.445;
      gravity*=.924;
    }else if(form==6.){
      float spoke=floor(.95493*a+.5)*1.047198+.427;
      float crystal=.677+.446*u;
      origin=power*vec3(cos(spoke)*crystal+.056*cx,sin(spoke)*crystal+.056*sy,.213*cx);
      origin.y+=.594;
      gravity*=.727;
      drag*=.914;
    }
  }
`
