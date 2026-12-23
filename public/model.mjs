// The plaster model: a round table, a disc of the real town cut out of the laser survey, and the sun above it.
// WebGL 2, no library. Metres throughout, the centre of the place at the origin, x to the east, y to the north, z up.

export const RADIUS = 140; // of the disc, in metres
const RAD = Math.PI / 180;

// ——— shaders ———

const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2D; precision highp sampler2DShadow;
`;
// The surface, read from the texture of heights: no vertex is stored anywhere.
const SURFACE = `
uniform sampler2D uHeights; uniform ivec2 uFrom; uniform int uSkip; uniform float uStep; uniform float uHalf; uniform float uBase; uniform float uHole; uniform float uRise;
float level(ivec2 c) { return texelFetch(uHeights, clamp(c, ivec2(0), textureSize(uHeights, 0) - 1), 0).r - uBase; }
ivec2 cell() { return (uFrom + ivec2(gl_VertexID >> 1, gl_InstanceID + (gl_VertexID & 1))) * uSkip; }
vec3 place(ivec2 c) { vec2 p = vec2(float(c.x) * uStep - uHalf, uHalf - float(c.y) * uStep); float z = level(c); if (uHole > 0. && max(abs(p.x), abs(p.y)) < uHole) z = -60.; return vec3(p, z * uRise); }
`;
const GROUND_VS = HEAD + SURFACE + `
uniform sampler2D uFacing; uniform mat4 uView; out vec3 vAt; out vec3 vNormal; out vec2 vWall; out vec2 vMap;
void main() {
  ivec2 c = cell(); vec3 p = place(c); vec4 f = texelFetch(uFacing, c, 0) * 2. - 1.;
  vNormal = vec3(f.xy, sqrt(max(0., 1. - dot(f.xy, f.xy)))); vWall = f.zw; vAt = p; vMap = (vec2(c) + .5) / vec2(textureSize(uHeights, 0)); gl_Position = uView * vec4(p, 1.);
}`;
const LIGHT = `
uniform vec3 uSun; uniform vec3 uSunTint; uniform vec3 uSky; uniform sampler2DShadow uShadow; uniform mat4 uLight; uniform float uHills[9]; uniform float uSunTan; uniform float uDay;
float hills(vec2 p) { // the skyline of the hills moves a little from one side of the disc to the other
  vec2 q = clamp(vec2(p.x + 150., 150. - p.y) / 150., 0., 1.9999); ivec2 c = ivec2(q); vec2 f = q - vec2(c); int e = c.y * 3 + c.x;
  float h = mix(mix(uHills[e], uHills[e + 1], f.x), mix(uHills[e + 3], uHills[e + 4], f.x), f.y);
  return smoothstep(-.006, .006, uSunTan - h);
}
float lit(vec3 p) {
  if (uDay <= 0.) return 0.;
  vec4 q = uLight * vec4(p, 1.); vec3 s = q.xyz * .5 + .5; s.z -= .0006; vec2 px = 1. / vec2(textureSize(uShadow, 0)); float sum = 0.;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) sum += texture(uShadow, vec3(s.xy + vec2(x, y) * px * 1.1, s.z));
  return sum / 9. * hills(p.xy);
}
`;
const GROUND_FS = HEAD + LIGHT + `
in vec3 vAt; in vec3 vNormal; in vec2 vWall; in vec2 vMap; out vec4 oColour;
uniform sampler2D uOpen; uniform sampler2D uKinds; uniform sampler2D uPhoto; uniform sampler2D uLayer; uniform float uPhotoMix; uniform float uLayerMix; uniform float uRadius; uniform vec3 uEye;
vec3 lin(vec3 c) { return c * c; }
void main() {
  float far = length(vAt.xy); if (far > uRadius) discard;
  vec3 g = normalize(cross(dFdx(vAt), dFdy(vAt))); if (dot(g, uEye - vAt) < 0.) g = -g;
  float wall = smoothstep(.62, .4, g.z); vec3 face_ = length(vWall) > .1 ? normalize(vec3(vWall, .06)) : g, n = normalize(mix(normalize(vNormal), face_, wall));
  // « ours »: a volume of the project, its walls too, although their foot lies over the cell next to it
  float kind = floor(texture(uKinds, vMap).r * 255. + .5), tree = kind == 3. ? 1. : 0., ours = max(step(8.5, kind), wall * step(8.5, texture(uKinds, vMap + vec2(-face_.x, face_.y) * 1.5 / vec2(textureSize(uKinds, 0))).r * 255.)), roof = kind == 2. ? 1. : ours, water = kind == 4. ? 1. : 0.;
  vec3 plaster = mix(vec3(.93, .86, .74), vec3(1., .965, .9), max(roof, wall * (1. - tree)));
  plaster = mix(plaster, vec3(.80, .83, .62), tree); plaster = mix(plaster, vec3(.62, .76, .86), water); plaster = mix(plaster, vec3(1., .30, .19), ours); // coral: what does not exist yet
  vec3 photo = lin(texture(uPhoto, vMap).rgb) * 1.5; photo = mix(photo, plaster * .82, max(ours, wall * (1. - tree) * .75));
  vec3 body = mix(plaster, photo, uPhotoMix);
  float open = mix(texture(uOpen, vMap).r, 1., .12); open *= mix(1., .82, wall);
  float face = max(dot(n, uSun), 0.), sun = face > 0. ? lit(vAt + n * mix(.28, .95, wall)) * smoothstep(0., .10, face) * (.38 + .70 * face) : 0.;
  vec3 c = body * (uSunTint * sun + uSky * (open * (.62 + .38 * n.z)) + vec3(.10, .045, .02) * uDay * (1. - open));
  if (uLayerMix > 0.) { vec4 l = texture(uLayer, vMap); vec3 flat_ = lin(l.rgb) * (.72 + .28 * n.z) * mix(.8, 1., open); c = mix(c, flat_, l.a * uLayerMix * (1. - wall * .55)); }
  oColour = vec4(sqrt(c), 1.);
}`;
const SHADOW_VS = HEAD + SURFACE + `
uniform mat4 uLight;
void main() { gl_Position = uLight * vec4(place(cell()), 1.); gl_Position.z = max(gl_Position.z, -gl_Position.w); }`; // what is closer to the sun than the frame still counts
const SHADOW_FS = HEAD + `void main() {}`;
// The edge of the disc, cut like a cake.
const RIM_VS = HEAD + `
uniform sampler2D uHeights; uniform float uBase; uniform float uRadius; uniform float uFoot; uniform float uRise; uniform mat4 uView; out vec3 vAt; out float vTop;
void main() {
  float a = float(gl_VertexID >> 1) / 1440. * 6.283185307; vec2 d = vec2(sin(a), cos(a)), p = d * (uRadius - .04), n = vec2(textureSize(uHeights, 0));
  vec2 c = (vec2(p.x + 150., 150. - p.y)) * 2.; vTop = texelFetch(uHeights, ivec2(clamp(c + .5, vec2(0.), n - 1.)), 0).r - uBase; vTop *= uRise;
  vAt = vec3(p, (gl_VertexID & 1) == 1 ? vTop : uFoot); gl_Position = uView * vec4(vAt, 1.);
}`;
const RIM_FS = HEAD + LIGHT + `
in vec3 vAt; in float vTop; out vec4 oColour; uniform float uFoot;
void main() {
  vec3 n = normalize(vec3(vAt.xy, 0.)); float face = max(dot(n, uSun), 0.), depth = clamp((vAt.z - uFoot) / 6., 0., 1.);
  vec3 body = mix(vec3(.90, .80, .66), vec3(.97, .90, .79), depth), c = body * (uSunTint * face * uDay * hills(vAt.xy) * .95 + uSky * mix(.42, .8, depth));
  oColour = vec4(sqrt(c), 1.);
}`;
// The table, with the compass drawn on it.
const TABLE_VS = HEAD + `out vec2 vClip; void main() { vClip = vec2(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1.); gl_Position = vec4(vClip, .99999, 1.); }`;
const TABLE_FS = HEAD + `
in vec2 vClip; out vec4 oColour; uniform mat4 uBack; uniform vec3 uEye; uniform float uFoot; uniform float uRadius; uniform vec3 uTable; uniform vec3 uTableShade; uniform vec2 uCast; uniform float uDay; uniform sampler2D uRose; uniform float uRoseSize; uniform float uLean;
void main() {
  vec4 q = uBack * vec4(vClip, 1., 1.); vec3 d = normalize(q.xyz / q.w - uEye); vec3 c = uTable;
  if (d.z < -.001) {
    vec2 p = uEye.xy + d.xy * ((uFoot - uEye.z) / d.z); float far = length(p);
    float t = dot(uCast, uCast) > 0. ? clamp(dot(p, uCast) / dot(uCast, uCast), 0., 1.) : 0., shade = (1. - smoothstep(uRadius - .6, uRadius + 1.2, length(p - uCast * t))) * uDay;
    float rest = exp(-max(far - uRadius, 0.) / 9.) * .35;
    c = mix(c, uTableShade, max(shade * .86, rest));
    float a = uLean, k = cos(a), s = sin(a); vec2 r = vec2(p.x * k + p.y * s, -p.x * s + p.y * k); vec4 ink = texture(uRose, vec2(r.x, -r.y) / uRoseSize * .5 + .5);
    if (max(abs(r.x), abs(r.y)) < uRoseSize) c = mix(c, ink.rgb / max(ink.a, .001), ink.a * .92);
    c = mix(uTable, c, smoothstep(9., 2.4, far / uRadius));
  }
  oColour = vec4(c, 1.);
}`;
// The hoops along which the sun travels, as ribbons of constant width on the screen.
const HOOP_VS = HEAD + `
layout(location = 0) in vec3 aFrom; layout(location = 1) in vec3 aTo; layout(location = 2) in vec4 aInk; uniform mat4 uView; uniform vec2 uScreen; uniform vec3 uCentre; uniform float uSize; uniform float uWide; out vec4 vInk; out float vSide;
void main() {
  vec4 a = uView * vec4(uCentre + aFrom * uSize, 1.), b = uView * vec4(uCentre + aTo * uSize, 1.); vec2 u = a.xy / a.w * uScreen, v = b.xy / b.w * uScreen, d = normalize(v - u + vec2(1e-5, 0.)), n = vec2(-d.y, d.x);
  float side = (gl_VertexID & 1) == 0 ? -1. : 1.; vec4 p = gl_VertexID < 2 ? a : b; float w = uWide * aInk.a; p.xy += (n * side * w + d * (gl_VertexID < 2 ? -.5 : .5)) / uScreen * p.w; vInk = vec4(aInk.rgb, 1.); vSide = side; gl_Position = p;
}`;
const HOOP_FS = HEAD + `in vec4 vInk; in float vSide; out vec4 oColour; void main() { float a = smoothstep(1., .55, abs(vSide)); oColour = vec4(vInk.rgb, 1.) * a; }`;

// ——— small matrices, by columns ———

const mul = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o; };
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = a => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const lookAt = (eye, to, up) => { const f = unit(sub(eye, to)), r = unit(cross(up, f)), u = cross(f, r); return Float32Array.of(r[0], u[0], f[0], 0, r[1], u[1], f[1], 0, r[2], u[2], f[2], 0, -dot(r, eye), -dot(u, eye), -dot(f, eye), 1); };
const perspective = (fov, ratio, a, b) => { const f = 1 / Math.tan(fov / 2); return Float32Array.of(f / ratio, 0, 0, 0, 0, f, 0, 0, 0, 0, (a + b) / (a - b), -1, 0, 0, 2 * a * b / (a - b), 0); };
const ortho = (w, h, a, b) => Float32Array.of(1 / w, 0, 0, 0, 0, 1 / h, 0, 0, 0, 0, -2 / (b - a), 0, 0, 0, -(b + a) / (b - a), 1);
function inverse(m) {
  const o = new Float32Array(16), a = Array.from({ length: 4 }, (_, r) => Array.from({ length: 8 }, (_, c) => c < 4 ? m[c * 4 + r] : c - 4 === r ? 1 : 0));
  for (let c = 0; c < 4; c++) { let p = c; for (let r = c; r < 4; r++) if (Math.abs(a[r][c]) > Math.abs(a[p][c])) p = r; [a[c], a[p]] = [a[p], a[c]]; const d = a[c][c]; for (let k = 0; k < 8; k++) a[c][k] /= d; for (let r = 0; r < 4; r++) if (r !== c) { const f = a[r][c]; for (let k = 0; k < 8; k++) a[r][k] -= f * a[c][k]; } }
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r][c + 4];
  return o;
}
const mix = (a, b, t) => a + (b - a) * t, mix3 = (a, b, t) => a.map((v, i) => mix(v, b[i], t)), ease = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

/** The colours of the light when the sun is this high (degrees). The eye adapts: lit ground stays bright from morning to evening. */
export function weather(el) {
  const day = ease(-1.2, .8, el), high = ease(1, 26, el), up = ease(-9, 1, el), adapt = 1 / (.38 + .7 * Math.sin(Math.max(el, 9) * RAD));
  return {
    day, tint: mix3([1.02, .47, .10], [.93, .80, .40], high).map(v => v * adapt), sky: mix3([.050, .046, .170], mix3([.170, .125, .330], [.135, .128, .345], high), up),
    table: mix3([.20, .175, .42], mix3([1, .60, .36], [1, .765, .122], ease(1, 24, el)), up), shade: mix3([.14, .12, .33], mix3([.62, .30, .44], [.52, .37, .58], ease(1, 30, el)), up),
  };
}

export class Model {
  constructor(canvas, { fine = true } = {}) {
    const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, preserveDrawingBuffer: false, powerPreference: 'high-performance' });
    if (!gl) throw new Error('webgl2');
    this.canvas = canvas; this.gl = gl; this.fine = fine; this.camera = { x: 0, y: 0, z: 0, turn: 200, tilt: 42, far: 520, fov: 30 }; this.sun = { az: 180, el: 40 }; this.lean = 0; this.dome = { x: 0, y: 0, z: 0, size: RADIUS * 1.12, show: true }; this.photoMix = 0; this.layerMix = 0; this.hills = new Float32Array(9); this.foot = -14; this.dirty = true; this.ratio = 1; this.shift = [0, 0]; this.rise = 1;
    this.shadowSize = Math.min(fine ? 4096 : 2048, gl.getParameter(gl.MAX_TEXTURE_SIZE));
    this.build();
  }
  build() {
    const gl = this.gl;
    const program = (vs, fs) => { const p = gl.createProgram(); for (const [type, text] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const s = gl.createShader(type); gl.shaderSource(s, text); gl.compileShader(s); gl.attachShader(p, s); p['s' + type] = s; } gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('shader: ' + (gl.getShaderInfoLog(p['s' + gl.VERTEX_SHADER]) || '') + (gl.getShaderInfoLog(p['s' + gl.FRAGMENT_SHADER]) || '') + gl.getProgramInfoLog(p)); const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name.replace('[0]', ''); u[n] = gl.getUniformLocation(p, n); } return { p, u }; };
    this.ground = program(GROUND_VS, GROUND_FS); this.shadow = program(SHADOW_VS, SHADOW_FS); this.rim = program(RIM_VS, RIM_FS); this.table = program(TABLE_VS, TABLE_FS); this.hoop = program(HOOP_VS, HOOP_FS);
    this.none = gl.createVertexArray(); this.textures = {}; const blank = (r, g, b, a) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, Uint8Array.of(r, g, b, a)); return t; };
    Object.assign(this.textures, { open: blank(200, 200, 200, 255), photo: blank(200, 200, 200, 255), layer: blank(0, 0, 0, 0), rose: blank(0, 0, 0, 0) });
    const d = this.depth = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, d); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, this.shadowSize, this.shadowSize);
    for (const [k, v] of [[gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    this.frame = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.frame); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, d, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    this.hoops = { vao: gl.createVertexArray(), buffer: gl.createBuffer(), count: 0 }; gl.bindVertexArray(this.hoops.vao); gl.bindBuffer(gl.ARRAY_BUFFER, this.hoops.buffer); for (const [i, size, at] of [[0, 3, 0], [1, 3, 12], [2, 4, 24]]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, size, gl.FLOAT, false, 40, at); gl.vertexAttribDivisor(i, 1); } gl.bindVertexArray(null);
  }
  texture(name, make, { filter = 'LINEAR', mip = false } = {}) {
    const gl = this.gl, t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); make(gl);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl[filter]);
    if (mip) { gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); const e = gl.getExtension('EXT_texture_filter_anisotropic'); if (e) gl.texParameteri(gl.TEXTURE_2D, e.TEXTURE_MAX_ANISOTROPY_EXT, 8); } else gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl[filter]);
    if (this.textures[name]) gl.deleteTexture(this.textures[name]); this.textures[name] = t; this.dirty = true;
  }
  /** A new place, or the same with a project drawn on it. */
  setPlace(place) {
    const { near, around, shown: kinds = place.kinds } = place; this.place = place; this.lean = place.lean;
    const smooth = calm(near.z, near.n); this.surface = smooth; let low = Infinity;
    for (let j = 0; j < near.n; j += 3) for (let i = 0; i < near.n; i += 3) if (Math.hypot(i - 300, j - 300) < 282) low = Math.min(low, smooth[j * near.n + i]);
    const c = near.n / 2; this.base = Math.min(near.z[c * near.n + c], place.bare[c * near.n + c]); this.foot = low - this.base - 9; this.high = 0; for (let k = 0; k < smooth.length; k += 7) this.high = Math.max(this.high, smooth[k] - this.base);
    this.texture('heights', gl => gl.texImage2D(gl.TEXTURE_2D, 0, gl.R32F, near.n, near.n, 0, gl.RED, gl.FLOAT, smooth), { filter: 'NEAREST' });
    this.texture('facing', gl => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, near.n, near.n, 0, gl.RGBA, gl.UNSIGNED_BYTE, this.faces = facings(smooth, near.n, near.step)), { filter: 'NEAREST' });
    if (around) this.setAround(around);
    this.texture('kinds', gl => gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, near.n, near.n, 0, gl.RED, gl.UNSIGNED_BYTE, kinds), { filter: 'NEAREST' });
    this.cast = null; this.dirty = true;
  }
  /** The same place with other heights inside a box of cells [i0, j0, i1, j1]: a project being moved. Only the box is worked out and sent again. */
  change(place, [i0, j0, i1, j1]) {
    const gl = this.gl, { near, shown: kinds = place.kinds } = place, n = near.n; this.place = place; i0 = Math.max(0, i0 - 5); j0 = Math.max(0, j0 - 5); i1 = Math.min(n - 1, i1 + 5); j1 = Math.min(n - 1, j1 + 5); const box = [i0, j0, i1, j1];
    calm(near.z, n, box, this.surface); facings(this.surface, n, near.step, box, this.faces); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) this.high = Math.max(this.high, this.surface[j * n + i] - this.base);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1); gl.pixelStorei(gl.UNPACK_ROW_LENGTH, n); gl.pixelStorei(gl.UNPACK_SKIP_PIXELS, i0); gl.pixelStorei(gl.UNPACK_SKIP_ROWS, j0);
    for (const [name, format, type, data] of [['heights', gl.RED, gl.FLOAT, this.surface], ['facing', gl.RGBA, gl.UNSIGNED_BYTE, this.faces], ['kinds', gl.RED, gl.UNSIGNED_BYTE, kinds]]) { gl.bindTexture(gl.TEXTURE_2D, this.textures[name]); gl.texSubImage2D(gl.TEXTURE_2D, 0, i0, j0, i1 - i0 + 1, j1 - j0 + 1, format, type, data); }
    gl.pixelStorei(gl.UNPACK_ROW_LENGTH, 0); gl.pixelStorei(gl.UNPACK_SKIP_PIXELS, 0); gl.pixelStorei(gl.UNPACK_SKIP_ROWS, 0); this.cast = null; this.dirty = true;
  }
  /** What stands around the disc is not shown, but its shadows are. */
  setAround(around) { this.texture('around', gl => gl.texImage2D(gl.TEXTURE_2D, 0, gl.R32F, around.n, around.n, 0, gl.RED, gl.FLOAT, around.z), { filter: 'NEAREST' }); this.cast = null; }
  setOpen(open) { const n = this.place.near.n; this.texture('open', gl => gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, n, n, 0, gl.RED, gl.UNSIGNED_BYTE, open)); }
  setPhoto(picture) { this.texture('photo', gl => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, picture), { mip: true }); }
  /** A coloured layer over the model: hours of sun, or what a project takes. RGBA, one pixel per cell. */
  setLayer(rgba) { const n = this.place?.near.n; if (rgba) this.texture('layer', gl => gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, n, n, 0, gl.RGBA, gl.UNSIGNED_BYTE, rgba)); this.layerMix = rgba ? 1 : 0; this.dirty = true; }
  /** What is drawn on the table around the disc: a square picture, `size` metres from the centre to its edge. */
  setRose(picture, size) { this.roseSize = size; this.texture('rose', gl => { gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, picture); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); }, { mip: true }); }
  /** The paths of the sun: lists of { points: [[x, y, z]…] on a sphere of radius 1, ink: [r, g, b], wide }. */
  setHoops(list) { const gl = this.gl, data = []; for (const { points, ink, wide } of list) for (let i = 1; i < points.length; i++) data.push(...points[i - 1], ...points[i], ...ink, wide); this.hoops.count = data.length / 10; gl.bindBuffer(gl.ARRAY_BUFFER, this.hoops.buffer); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.DYNAMIC_DRAW); this.dirty = true; }
  setSun(az, el, hills) { this.sun = { az, el }; if (hills) this.hills = hills; this.cast = null; this.dirty = true; }

  /** Unit vector from the ground to the sun, on the grid of the map. */
  toward(az = this.sun.az, el = this.sun.el) { const a = (az - this.lean) * RAD, h = el * RAD; return [Math.sin(a) * Math.cos(h), Math.cos(a) * Math.cos(h), Math.sin(h)]; }
  matrices(w, h) {
    const c = this.camera, a = c.turn * RAD, t = c.tilt * RAD, eye = [c.x + Math.sin(a) * Math.cos(t) * c.far, c.y + Math.cos(a) * Math.cos(t) * c.far, c.z + Math.sin(t) * c.far];
    const up = c.tilt > 89 ? [-Math.sin(a), -Math.cos(a), 0] : [0, 0, 1], lens = perspective(c.fov * RAD, w / h, Math.max(2, c.far * .06), c.far + 1400); lens[8] = this.shift[0]; lens[9] = this.shift[1];
    this.eye = eye; this.view = mul(lens, lookAt(eye, [c.x, c.y, c.z], up)); this.back = inverse(this.view); return this.view;
  }
  castShadows() {
    const gl = this.gl, s = this.toward(this.sun.az, Math.max(this.sun.el, .5)), up = Math.abs(s[2]) > .98 ? [0, 1, 0] : [0, 0, 1], sinE = s[2], R = RADIUS + 2, tall = this.high + 4 - this.foot, mid = (this.high + this.foot) / 2;
    const high = Math.min(R * 1.05, R * sinE + tall / 2 * Math.sqrt(1 - sinE * sinE) + 2), eye = [s[0] * 700, s[1] * 700, s[2] * 700 + mid]; this.lightView = mul(ortho(R, high, 20, 1400), lookAt(eye, [0, 0, mid], up));
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.frame); gl.viewport(0, 0, this.shadowSize, this.shadowSize); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LESS); gl.enable(gl.CULL_FACE); gl.cullFace(gl.FRONT); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.2, 2);
    const { p, u } = this.shadow; gl.useProgram(p); gl.bindVertexArray(this.none); gl.uniformMatrix4fv(u.uLight, false, this.lightView); gl.uniform1f(u.uBase, this.base); gl.uniform1f(u.uRise, this.rise); gl.uniform1i(u.uHeights, 0); gl.activeTexture(gl.TEXTURE0);
    const sheet = (texture, n, step, skip, hole) => { gl.bindTexture(gl.TEXTURE_2D, texture); const m = Math.floor((n - 1) / skip); gl.uniform1i(u.uSkip, skip); gl.uniform1f(u.uStep, step); gl.uniform1f(u.uHalf, n * step / 2); gl.uniform1f(u.uHole, hole); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 2 * (m + 1), m); };
    sheet(this.textures.heights, this.place.near.n, this.place.near.step, this.fine ? 1 : 2, 0); if (this.sun.el < 50 && this.textures.around && this.place.around) sheet(this.textures.around, this.place.around.n, this.place.around.step, this.fine ? 1 : 2, 148.5);
    gl.disable(gl.POLYGON_OFFSET_FILL); gl.disable(gl.CULL_FACE); gl.bindFramebuffer(gl.FRAMEBUFFER, null); this.cast = true;
  }
  light(u, w) {
    const gl = this.gl, s = this.toward(); gl.uniform3fv(u.uSun, s); gl.uniform3fv(u.uSunTint, w.tint); gl.uniform3fv(u.uSky, w.sky); gl.uniform1f(u.uDay, w.day); gl.uniform1f(u.uSunTan, Math.tan(Math.max(this.sun.el, -5) * RAD)); if (u.uHills) gl.uniform1fv(u.uHills, this.hills); if (u.uLight) gl.uniformMatrix4fv(u.uLight, false, this.lightView); if (u.uShadow) { gl.uniform1i(u.uShadow, 5); gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, this.depth); }
  }
  /** Draws one picture of w × h pixels on the canvas (or in `target`, a framebuffer). */
  draw(w = this.canvas.width, h = this.canvas.height, target = null) {
    if (!this.place) return;
    const gl = this.gl, light = weather(this.sun.el), view = this.matrices(w, h), bind = (unit_, t) => { gl.activeTexture(gl.TEXTURE0 + unit_); gl.bindTexture(gl.TEXTURE_2D, t); };
    if (!this.cast) this.castShadows();
    gl.bindFramebuffer(gl.FRAMEBUFFER, target); gl.viewport(0, 0, w, h); gl.clear(gl.DEPTH_BUFFER_BIT | gl.COLOR_BUFFER_BIT); gl.bindVertexArray(this.none);
    { const { p, u } = this.table, e = Math.max(this.sun.el, 3) * RAD, s = this.toward(), l = -this.foot / Math.tan(e), k = Math.hypot(s[0], s[1]) || 1; gl.disable(gl.DEPTH_TEST); gl.useProgram(p); gl.uniformMatrix4fv(u.uBack, false, this.back); gl.uniform3fv(u.uEye, this.eye); gl.uniform1f(u.uFoot, this.foot); gl.uniform1f(u.uRadius, RADIUS); gl.uniform3fv(u.uTable, light.table); gl.uniform3fv(u.uTableShade, light.shade); gl.uniform2f(u.uCast, -s[0] / k * l, -s[1] / k * l); gl.uniform1f(u.uDay, light.day); gl.uniform1f(u.uRoseSize, this.roseSize ?? 1); gl.uniform1f(u.uLean, this.lean * RAD); gl.uniform1i(u.uRose, 0); bind(0, this.textures.rose); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.enable(gl.DEPTH_TEST); }
    { const { p, u } = this.ground, n = this.place.near.n, [i0, j0, i1, j1] = this.seen(); gl.useProgram(p); gl.uniform2i(u.uFrom, i0, j0); this.light(u, light); gl.uniformMatrix4fv(u.uView, false, view); gl.uniform1i(u.uSkip, 1); gl.uniform1f(u.uStep, this.place.near.step); gl.uniform1f(u.uHalf, n * this.place.near.step / 2); gl.uniform1f(u.uBase, this.base); gl.uniform1f(u.uHole, 0); gl.uniform1f(u.uRise, this.rise); gl.uniform1f(u.uRadius, RADIUS); gl.uniform3fv(u.uEye, this.eye); gl.uniform1f(u.uPhotoMix, this.photoMix); gl.uniform1f(u.uLayerMix, this.layerMix);
      for (const [i, name, key] of [[0, 'heights', 'uHeights'], [1, 'open', 'uOpen'], [2, 'kinds', 'uKinds'], [3, 'photo', 'uPhoto'], [4, 'layer', 'uLayer'], [6, 'facing', 'uFacing']]) { gl.uniform1i(u[key], i); bind(i, this.textures[name]); } gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 2 * (i1 - i0 + 1), j1 - j0); }
    { const { p, u } = this.rim; gl.useProgram(p); this.light(u, light); gl.uniformMatrix4fv(u.uView, false, view); gl.uniform1f(u.uBase, this.base); gl.uniform1f(u.uRise, this.rise); gl.uniform1f(u.uRadius, RADIUS); gl.uniform1f(u.uFoot, this.foot); gl.uniform1i(u.uHeights, 0); bind(0, this.textures.heights); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 2882); }
    if (this.dome.show && this.hoops.count) { const { p, u } = this.hoop; gl.useProgram(p); gl.bindVertexArray(this.hoops.vao); gl.uniformMatrix4fv(u.uView, false, view); gl.uniform2f(u.uScreen, w / 2, h / 2); gl.uniform3f(u.uCentre, this.dome.x, this.dome.y, this.dome.z); gl.uniform1f(u.uSize, this.dome.size); gl.uniform1f(u.uWide, 1.1 * this.ratio); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.hoops.count); gl.depthMask(true); gl.disable(gl.BLEND); gl.bindVertexArray(this.none); }
    this.dirty = false;
  }
  /** Where a point falls on the last picture drawn: 0 to 1 from the left and from the top. */
  spot(x, y, z) { const v = this.view, w = v[3] * x + v[7] * y + v[11] * z + v[15]; return [(v[0] * x + v[4] * y + v[8] * z + v[12]) / w * .5 + .5, .5 - (v[1] * x + v[5] * y + v[9] * z + v[13]) / w * .5]; }
  /** Where a point of the model falls on the canvas, in CSS pixels; `hidden` when something stands before it. */
  project(x, y, z) {
    const v = this.view, w = v[3] * x + v[7] * y + v[11] * z + v[15], r = this.canvas.getBoundingClientRect(); if (w <= 0) return null;
    return { x: ((v[0] * x + v[4] * y + v[8] * z + v[12]) / w * .5 + .5) * r.width, y: (.5 - (v[1] * x + v[5] * y + v[9] * z + v[13]) / w * .5) * r.height };
  }
  /** The point behind (u, v) of the picture, -1 to 1 from the left and from the bottom, as deep as the nearest thing that can be seen (z = -1) or the farthest (1). */
  behind(u, v, z) { const b = this.back, w = b[3] * u + b[7] * v + b[11] * z + b[15]; return [0, 1, 2].map(i => (b[i] * u + b[4 + i] * v + b[8 + i] * z + b[12 + i]) / w); }
  ray(px, py) { const r = this.canvas.getBoundingClientRect(); return { from: this.eye, way: unit(sub(this.behind(px / r.width * 2 - 1, 1 - py / r.height * 2, 1), this.eye)) }; }
  /** The part of the grid that can be on the picture, [first column, first row, last column, last row]: from close by, or from above, most of the disc is out of sight, and drawing it all is what takes time. */
  seen() {
    const { n, step } = this.place.near, half = n * step / 2, X = [], Y = [];
    for (const [u, v] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const a = this.behind(u, v, -1), b = this.behind(u, v, 1); for (const z of [this.foot, Math.max(this.high, 0) + 1]) { const t = (z - a[2]) / (b[2] - a[2]); if (!(t >= 0 && t <= 1)) return [0, 0, n - 1, n - 1]; X.push(a[0] + t * (b[0] - a[0])); Y.push(a[1] + t * (b[1] - a[1])); } }
    const in_ = k => Math.max(0, Math.min(n - 1, k)); return [in_(Math.floor((Math.min(...X) + half) / step) - 2), in_(Math.floor((half - Math.max(...Y)) / step) - 2), in_(Math.ceil((Math.max(...X) + half) / step) + 2), in_(Math.ceil((half - Math.min(...Y)) / step) + 2)];
  }
  height(x, y) { const n = this.place.near.n, i = Math.max(0, Math.min(n - 1, Math.round((x + 150) * 2))), j = Math.max(0, Math.min(n - 1, Math.round((150 - y) * 2))); return this.surface[j * n + i] - this.base; }
  /** What is under the pointer: { x, y, z, wall } on the disc, or null. */
  pick(px, py) {
    if (!this.back) return null;
    const { from, way } = this.ray(px, py), top = this.high + 1; let t = way[2] < 0 && from[2] > top ? (top - from[2]) / way[2] : 0, before = null;
    for (const end = t + 1500; t < end; t += .2) {
      const x = from[0] + way[0] * t, y = from[1] + way[1] * t, z = from[2] + way[2] * t; if (z < this.foot) return null;
      if (Math.hypot(x, y) > RADIUS) { before = null; continue; }
      const h = this.height(x, y); if (z <= h) return { x, y, z: Math.min(h, z + .1), wall: before !== null && h - before > 2.2 && h - z > .6 }; before = h;
    }
    return null;
  }
}

/** The laser's grain is taken off roofs and lawns, edges are left sharp: each cell moves toward the neighbours that lie on its own surface. */
function calm(z, n, [i0, j0, i1, j1] = [0, 0, n - 1, n - 1], out = Float32Array.from(z)) {
  for (let j = Math.max(1, j0); j <= Math.min(n - 2, j1); j++) for (let i = Math.max(1, i0); i <= Math.min(n - 2, i1); i++) {
    const k = j * n + i, c = z[k]; let sum = c * 2, weight = 2;
    for (const q of [k - 1, k + 1, k - n, k + n]) { const d = Math.abs(z[q] - c); if (d < .45) { const w = 1 - d / .45; sum += z[q] * w; weight += w; } }
    for (const q of [k - n - 1, k - n + 1, k + n - 1, k + n + 1]) { const d = Math.abs(z[q] - c); if (d < .45) { const w = .6 * (1 - d / .45); sum += z[q] * w; weight += w; } }
    out[k] = sum / weight;
  }
  return out;
}

/** Which way each cell faces: its own slope (x, y of the normal), and the wall it belongs to (a direction on the plan). */
function facings(z, n, step, [i0, j0, i1, j1] = [0, 0, n - 1, n - 1], out = new Uint8Array(n * n * 4)) {
  const gentle = (a, b) => a * b <= 0 ? 0 : Math.abs(a) < Math.abs(b) ? a : b, pack = v => Math.round((v + 1) * 127.5);
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
    const k = j * n + i, c = z[k], l = i ? c - z[k - 1] : 0, r = i < n - 1 ? z[k + 1] - c : 0, u = j ? z[k - n] - c : 0, d = j < n - 1 ? c - z[k + n] : 0;
    const gx = gentle(l, r) / step, gy = gentle(u, d) / step, w = Math.hypot(gx, gy, 1); out[4 * k] = pack(-gx / w); out[4 * k + 1] = pack(-gy / w); out[4 * k + 2] = out[4 * k + 3] = 128;
    if (Math.max(Math.abs(l), Math.abs(r), Math.abs(u), Math.abs(d)) < .9 || i < 3 || j < 3 || i > n - 4 || j > n - 4) continue;
    let sx = 0, sy = 0; // the steps of a slanting wall average out over three metres
    for (let q = -3; q <= 3; q++) for (let p = -3; p <= 3; p++) { const h = Math.max(-5, Math.min(5, z[k + q * n + p] - c)), f = 1 / (1 + p * p + q * q); sx -= h * p * f; sy += h * q * f; }
    const s = Math.hypot(sx, sy) || 1; out[4 * k + 2] = pack(sx / s); out[4 * k + 3] = pack(sy / s);
  }
  return out;
}
