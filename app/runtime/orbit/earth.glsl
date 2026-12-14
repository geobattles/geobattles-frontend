#version 300 es
precision highp float;
precision highp sampler2D;

uniform sampler2D uNight;
uniform sampler2D uLights;
uniform vec2 uLightOrigin;
uniform vec2 uLightScale;
uniform float uLightMix;
uniform sampler2D uTerrain;
uniform float uHasTerrain;
uniform sampler2D uClouds;
uniform float uCloudCover;
uniform sampler2D uPillars;
uniform float uHasPillars;
uniform vec2 uSize;
uniform vec2 uCenter;
uniform vec2 uEye;
uniform float uRoll;
uniform float uRadius;
uniform float uTime;
in vec2 screen;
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

vec3 saturn(vec3 background, vec2 pixel) {
    float radius = min(.029 * uSize.y, .032 * uSize.x);
    vec2 center = uSize * vec2(.135, .255) - radius * vec2(.23 * sin(uEye.x), .12 * uEye.y);
    vec2 p = (pixel - center) / radius;
    if (abs(p.x) > 2.5 || abs(p.y) > 1.4) return background;

    // Work in the tilted equatorial frame, with positive z toward the viewer.
    p = mat2(.949, .316, -.316, .949) * p;
    vec3 sun = normalize(vec3(.82, .5, .31));
    float aa = .65 / radius;
    vec2 disc = p / vec2(1., .93);
    float d = length(disc);
    float body = 1. - smoothstep(1. - aa, 1. + aa, d);
    vec3 n = vec3(disc, sqrt(max(0., 1. - dot(disc, disc))));
    float latitude = dot(n, vec3(0., -.95, .31));
    float bands = .5 + .31 * sin(18. * latitude) + .17 * sin(33. * latitude + .4);
    vec3 haze = mix(vec3(.66,.44,.27), vec3(.99,.88,.69), bands);
    float light = sqrt(max(0., dot(n, sun)));
    vec3 planet = mix(vec3(.038,.054,.096), haze, light);
    planet += vec3(.18,.22,.28) * exp(-n.z * 6.) * (.36 + light);
    vec3 result = mix(background, planet, body);

    // The near half passes in front of the globe. Foreshortening widens
    // the filter on the thin arcs, keeping the Cassini gap soft on phones.
    vec2 plane = vec2(p.x, p.y / .31);
    float r = length(plane);
    float edge = aa * (1. + 2.2 * abs(plane.y) / max(.1, r));
    float rings = smoothstep(1.23 - edge, 1.4 + edge, r) * (1. - smoothstep(2.28 - edge, 2.28 + edge, r));
    float gap = smoothstep(.02, .07 + edge, abs(r - 1.96));
    vec3 ring = vec3(p, .95 * plane.y);
    float shadow = length(ring - sun * min(0., dot(ring, sun)));
    float lit = .23 + .77 * smoothstep(.88, 1.06, shadow);
    vec3 ice = mix(vec3(.91,.82,.67), vec3(.65,.62,.56), smoothstep(1.8, 2.1, r));
    float visible = p.y > 0. ? 1. : 1. - body;
    return mix(result, ice * lit, visible * rings * gap * (.71 + .06 * cos(29. * r)));
}

vec3 sky(vec2 pixel, float height) {
    vec2 pos = pixel / uSize;
    vec2 grid = pos * vec2(uSize.x/uSize.y, 1.) * 900. + vec2(sin(uEye.x) * 26., uEye.y * 10.);
    float fine = stars(grid/14., 24.);
    float bright = stars(grid/68. + 2.71, 66.);
    vec3 base = vec3(.004,.012,.036) + vec3(.013,.039,.088) * exp(-height * 8.);
    float width = min(uSize.x * .28, uSize.y * .31);
    vec2 center = uSize * vec2(.865, uSize.x < uSize.y ? .24 : .206);
    vec2 nebula = .5 + (pixel - center) / vec2(width, width * .5);
    if (uHasPillars > .5 && all(lessThan(abs(nebula - .5), vec2(.5)))) {
        base += textureLod(uPillars, nebula, log2(640. / width)).rgb * .55;
    }
    base += vec3(.59,.79,1.) * (.63 * fine + bright);
    base = saturn(base, pixel);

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

#ifdef FLIGHT
uniform float uApproach;
uniform float uRound;
float exposedLights(sampler2D lights, vec2 uv, vec2 stepUV);
#endif

vec3 cityLights(vec2 uv, float world, float viewDot) {
    // The flight to Cuba can end a full turn east of the canonical longitude.
    // Wrap it before looking up the regional tile, then soften the tile edges.
    vec2 local = (vec2(fract(uv.x), uv.y) - uLightOrigin) * uLightScale;
    vec2 edge = min(local, 1. - local);
    float weight = smoothstep(0., .09, min(edge.x, edge.y)) * smoothstep(.08, .36, viewDot) * uLightMix;
    float fine = texture(uLights, local, -.22).r;
    float district = texture(uLights, local, 1.35).r;
    float intensity = mix(max(0., world - .044), fine, weight);
    float nearby = mix(max(0., textureLod(uNight, uv, 1.).r - .053), district, weight);
    float halo = max(0., textureLod(uNight, uv, 2.8).r - .061);
    #ifdef FLIGHT
    // At low altitude the base mip fills several pixels. Keep the glow
    // local to roads and city blocks and leave room for bright cores.
    float close = smoothstep(2600., 6900., uRadius) * weight;
    if (close > 0.) {
        float blocks = textureLod(uLights, local, 1.15).r;
        nearby = mix(nearby, blocks, close);
        intensity = mix(intensity, .63 * fine + .16 * blocks, close);
        halo = mix(halo, textureLod(uLights, local, 3.2).r * .62, close);
    }
    // Sample along the projected zoom direction, including camera roll.
    // Screen Y increases downwards while fragment Y increases upwards.
    if (uApproach > .41 && uApproach < .71) {
        vec2 delta = (screen - vec2(.5,.47)) * uSize;
        vec2 radial = dFdx(uv) * delta.x - dFdy(uv) * delta.y;
        float exposure = smoothstep(.41,.59,uApproach) * (1. - smoothstep(.63,.71,uApproach));
        vec2 stepUV = clamp(radial,vec2(-.18),vec2(.18)) * .024 * exposure;
        float smear = weight > .5 ? exposedLights(uLights, local, stepUV * uLightScale) : exposedLights(uNight, uv, stepUV);
        intensity = mix(intensity, smear, .61 * exposure);
    }
    #endif

    // Small roads stay amber. Only a city's hottest points approach white.
    float core = clamp(intensity + .47 * (intensity - nearby), 0., 1.);
    float hot = smoothstep(.25, 1., core);
    vec3 lamps = vec3(1.63, .93, .31) * core + vec3(.08, .24, .58) * hot * hot;
    vec3 haze = vec3(1., .51, .15) * (.44 * nearby + .85 * halo);
    return lamps + haze;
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

    float intensity = texture(uNight, uv, -.42).r;
    vec3 cities = cityLights(uv, intensity, viewDot);

    float relief = mix(.36 * smoothstep(.016,.03,intensity), texture(uTerrain,uv,-.25).r, uHasTerrain);
    vec3 sea = vec3(.004,.033,.077) + vec3(.005,.077,.155) * (1. - viewDot);
    float ridge = max(0., relief - textureLod(uTerrain, uv, 1.65).r) * uHasTerrain;
    #ifdef FLIGHT
    // Let the night lights take over as we out-resolve the global relief.
    float detail = smoothstep(4200., 9700., uRadius);
    ridge *= 1. - .86 * detail;
    relief *= 1. - .32 * detail;
    #endif
    vec3 land = vec3(.009,.027,.049) + vec3(.16,.27,.39) * (relief * relief + .74 * ridge);
    vec3 ground = mix(sea, land, smoothstep(.06,.32,relief));
    // Moonlit wisps catch slightly more light on the side facing the limb.
    vec2 weatherUV = uv + vec2(.003 - uTime * .00012, -.0015);
    float cloud = texture(uClouds,weatherUV).r * uCloudCover;
    float shade = texture(uClouds,weatherUV + vec2(.0012,-.0009)).r * uCloudCover;
    float filaments = texture(uClouds, vec2(7. * weatherUV.x, 1.6 * weatherUV.y - .26)).r;
    float wisps = cloud * (.18 + .19 * (1. - viewDot) + .43 * filaments) + max(0., cloud - shade) * .64;
    ground += vec3(.37,.59,.84) * wisps + cities * (1. - cloud * .28);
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

#ifdef FLIGHT
vec4 flyThroughAir(vec3 base, vec2 ds, float height);
#endif

void main() {
    #ifdef FLIGHT
    // The horizon fully covers Earth on both legs of the flight here.
    // Skip the globe, lights and sky, including while the street clears.
    if (uApproach >= .87) {
        color = flyThroughAir(vec3(0.), vec2(0.), 0.);
        return;
    }
    #endif
    vec2 pixel = screen * uSize;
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
    #ifdef FLIGHT
    color = flyThroughAir(base, ds, height);
    #else
    color = vec4(base, 1.);
    #endif
}
