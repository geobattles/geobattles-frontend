#version 300 es
precision highp float;

uniform sampler2D uNight;
uniform sampler2D uTerrain;
uniform float uHasTerrain;
uniform sampler2D uClouds;
uniform float uCloudCover;
uniform vec2 uSize;
uniform vec2 uCenter;
uniform vec2 uEye;
uniform float uRoll;
uniform float uRadius;
uniform float uTime;
out vec4 color;

const float PI = 3.14159265;
const float focal = 2.82842712; // sqrt(3² - 1), as in projection.ts

float hash(vec2 p) {
    vec3 a = fract(p.xyx * vec3(0.1031, 0.1030, 0.0973));
    a += dot(a, a.yzx + 33.33);
    return fract((a.x + a.y) * a.z);
}

float stars(vec2 grid, float size) {
    vec2 tile = floor(grid);
    float seed = hash(tile);
    vec2 center = .13 + .74 * vec2(hash(tile + 28.), hash(tile - 63.));
    float d = length(fract(grid) - center) * size;
    float sparkle = .8 + .17 * sin(uTime * 1.6 + seed * 230.);
    return (exp(-d*d) + .16 * exp(-d * .55)) * smoothstep(.5, 1., seed) * sparkle;
}

vec3 sky(vec2 pixel, float height) {
    vec2 pos = pixel / uSize;
    vec2 grid = pos * vec2(uSize.x/uSize.y, 1.) * 900. + vec2(sin(uEye.x) * 26., uEye.y * 10.);
    float fine = stars(grid/14., 24.);
    float bright = stars(grid/68. + 2.71, 66.);
    vec3 base = vec3(.004,.012,.036) + vec3(.013,.039,.088) * exp(-height * 8.);
    base += vec3(.59,.79,1.) * (.63 * fine + bright);

    // A brief, occasional trail well away from the title and pin targets.
    float t = mod(uTime + 12., 19.);
    if (t < 1.35) {
        vec2 head = vec2(.35 - .34*t, .08 + .21*t);
        vec2 line = (pos - head) * uSize / uSize.y;
        vec2 path = normalize(vec2(.34*uSize.x,-.21*uSize.y));
        float along = dot(line,path);
        float across = dot(line,vec2(-path.y,path.x));
        float trail = exp(-abs(across)*890.-abs(along)*20.) * smoothstep(-.002,.002,along);
        float pulse = smoothstep(0.,.32,t) * (1.-smoothstep(.72,1.35,t));
        base += vec3(.64,.86,1.) * pulse * (trail + 1.65*exp(-length(line)*390.));
    }
    return base;
}

vec3 surface(vec2 p, float viewDot) {
    // Intersect a perspective camera ray with a unit sphere. Undo the
    // horizon roll and camera latitude before sampling longitude/latitude.
    vec2 local = mat2(cos(uRoll), -sin(uRoll), sin(uRoll), cos(uRoll)) * p;
    float depth = focal * (3. - viewDot) / (8. + dot(p,p));
    vec3 n = vec3(local * depth, 3. - focal * depth);
    float c = cos(uEye.y);
    float s = sin(uEye.y);
    vec3 axis = vec3(n.x, n.y * c + n.z * s, n.z * c - n.y * s);
    vec2 uv = vec2(.5 + (uEye.x + atan(axis.x, axis.z)) / (2. * PI), .5 - asin(clamp(axis.y,-1.,1.)) / PI);

    // Preserve individual lights up close, but integrate their radiance on
    // the receding limb. Wider mip levels provide bloom in the same pass.
    float intensity = texture(uNight, uv, -.42).r;
    float surrounding = textureLod(uNight, uv, 1.55).r;
    float halo = textureLod(uNight, uv, 3.6).r;
    float core = clamp(intensity + (intensity - surrounding) * .32, 0., 1.);
    float lights = smoothstep(.048, .91, core);
    float glow = max(0.,surrounding - .057) * .59 + max(0.,halo - .064) * .48;
    vec3 cities = vec3(1.,.43,.075) * (glow + lights * 1.42) + vec3(.3,.45,.62) * lights * lights;

    float relief = mix(.36 * smoothstep(.016,.03,intensity), texture(uTerrain,uv,-.25).r, uHasTerrain);
    vec3 sea = vec3(.006,.039,.086) + vec3(.005,.067,.14) * (1. - viewDot);
    vec3 land = vec3(.014,.036,.058) + vec3(.18,.275,.34) * relief * relief;
    vec3 ground = mix(sea, land, smoothstep(.03,.24,relief));
    // Moonlit wisps catch slightly more light on the side facing the limb.
    vec2 weatherUV = uv + vec2(.003 - uTime * .00012, -.0015);
    float cloud = texture(uClouds,weatherUV).r * uCloudCover;
    float shade = texture(uClouds,weatherUV + vec2(.0012,-.0009)).r * uCloudCover;
    float wisps = cloud * (.28 + .24 * (1.-viewDot)) + max(0.,cloud-shade) * .52;
    ground += vec3(.32,.54,.79) * wisps + cities * (1. - cloud * .36);
    float air = .56 * exp(-viewDot * 5.2) + .063 * (1. - viewDot);
    return mix(ground, vec3(.21,.51,.89), air);
}

// Vary the height of the faint, backlit upper atmosphere along the arc.
vec3 airglow(vec2 p, float height) {
    float a = atan(p.x,p.y);
    float wave = sin(17.*a + .21*uTime) + .48*sin(39.*a - .13*uTime);
    float band = .022 + .006*wave;
    float fold = sin(148.*a + 9.*wave + .55*uTime);
    float energy = smoothstep(.1,.65,p.y) * (.5-.5*sin(5.*a+.18*uTime));
    float ribbon = exp(-abs(height-band)*92.);
    float rays = exp(-abs(height-band)*36.) * (.62 + .18*fold + .09*sin(389.*a + wave));
    return vec3(.025,.88,.65) * energy * (.11*ribbon+.19*rays) * smoothstep(0.,.016,height);
}

void main() {
    vec2 pixel = vec2(gl_FragCoord.x, uSize.y - gl_FragCoord.y);
    vec2 p = (pixel - uCenter) / uRadius;
    p.y = -p.y;
    float r2 = dot(p,p);
    float height = (sqrt(r2) - 1.) * uRadius / uSize.y;
    float thickness = abs(height);
    float viewDot = sqrt(max(0.,1. - r2));
    vec3 base;
    if (r2 > 1.) base = sky(pixel, height) + airglow(p,height);
    else base = surface(p, viewDot);

    // A narrow amber crescent against the cool atmospheric rim.
    float sunX = clamp((uSize.x * .84 - uCenter.x) / uRadius, -.62, .68);
    vec2 sun = vec2(sunX, sqrt(1. - sunX * sunX));
    vec2 ds = (p - sun) * (uRadius / uSize.y);
    float d = length(ds) * max(1., uSize.y / uSize.x * .80);
    float warm = exp(-d * 8.0);
    float air = exp(-thickness * 69.) * .49 + exp(-thickness * 310.) * .88;
    base += mix(vec3(.11,.55,.91), vec3(.98,.56,.27), warm) * air;
    base += vec3(.15,.24,.31) * exp(-thickness * 620.);
    float streak = exp(-abs(height) * 114. - d * 6.);
    base += vec3(1.,.39,.11) * (warm * .39 + streak * .94 + exp(-d * 54.) * 1.12);
    base += vec3(1.,.89,.68) * (exp(-d * 155.) * 2.1 + exp(-d * 18. - abs(height) * 405.) * .90);
    base += (hash(pixel) - .5) * .009;
    color = vec4(base, 1.);
}
