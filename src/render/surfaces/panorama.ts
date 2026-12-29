/**
 * The upper hemisphere is stored as logarithmic radiance relative to the
 * median of each capture. See tools/radiance.ts. A full turn wraps exactly
 * once. The sun and horizon remain fixed when a user changes solar altitude.
 * textureLod gives the sky and its rough specular reflections independent
 * footprints and avoids a derivative discontinuity at the rear meridian.
 */
export const panorama = `
uniform sampler2D ngSky;
uniform vec3 ngCapture;
vec3 ngRadiance(vec3 ray,vec3 disc,float blur) {
  vec2 axis=normalize(disc.xz+vec2(.0000001,0.));
  float along=dot(ray.xz,axis);
  float right=dot(ray.xz,vec2(-axis.y,axis.x));
  float longitude=atan(right,along+.0000001)*.159154943;
  float v=asin(clamp(ray.y,0.,1.))*.636619772;
  float elevation=max(.018,asin(clamp(disc.y,0.,.999))*.636619772);
  // Interpolate between the two spherical latitudes. At twilight keep
  // the upper cloud field in view when the disc sinks below the horizon.
  float upper=clamp((v-elevation)/(1.-elevation),0.,1.);
  float lower=clamp(v/elevation,0.,1.);
  float sampleV=upper*(1.-ngCapture.y)+lower*ngCapture.y;
  vec2 texel=vec2(ngCapture.x+longitude,sampleV);
  vec3 k=textureLod(ngSky,texel,blur+ngCapture.z).rgb*255.;
  vec3 low=k/64.;
  vec3 stops=(k-112.)*.025+max(k-192.,0.)*.225;
  return mix(low*low,exp2(stops),step(vec3(32.),k));
}
vec3 ngSkyDisplay(vec3 light) {
  // Filmic shoulder. Preserve colour ratios in bright clouds as the
  // solar disc rolls to white. The rest of the sky pass works in sRGB.
  vec3 a=light*1.14;
  vec3 display=sqrt(a/(a+.87));
  float grey=dot(display,vec3(.2126,.7152,.0722));
  return max(vec3(0.),mix(vec3(grey),display,1.34));
}
`
