uniform sampler2D uFlightNoise;

// Stretch the city lights along the camera path in both directions.
float exposedLights(sampler2D lights, vec2 uv, vec2 stepUV) {
    float a = textureLod(lights, uv + stepUV, 0.).r;
    float b = textureLod(lights, uv + stepUV * 2., .45).r;
    float c = textureLod(lights, uv + stepUV * 3., .85).r;
    return max(0., dot(vec3(a,b,c), vec3(.52,.38,.26)) - .05);
}

// A polar field of short, tapering exposures. Each lane moves outwards
// at constant world speed, so the apparent speed grows near the edges.
float streaks(vec2 ray, float speed, float seed) {
    float r = length(ray);
    if (r < .15) return 0.;
    float lane = (atan(ray.y, ray.x) / (2. * PI) + .5) * 384.;
    float index = floor(lane);
    vec2 key = vec2(index, seed);
    float phase = hash(key + 8.3);
    float head = .13 * exp2(3.55 * fract(phase + speed));
    float tail = (head - r) / head;
    float envelope = smoothstep(-.018, .013, tail) * (1. - smoothstep(.01, .13 + .36 * phase, tail));
    float across = abs(fract(lane) - .18 - .64 * hash(key));
    float width = max(.035, 42. / (r * uSize.y));
    float profile = 1. - smoothstep(0., width, across);
    profile += .23 * (1. - smoothstep(0., width * 3., across));
    return envelope * profile * smoothstep(.48, .98, hash(key + 42.)) * smoothstep(.15,.43,r);
}

// Project a field of lights onto the plane below the camera. Narrow
// ribbons near the flight path and distant, smaller pools of amber share
// one vanishing point. This invented landscape never samples the answer.
vec3 lightField(vec2 p, float altitude, float travel, float seed) {
    float z = altitude / max(.035, p.y);
    float x = p.x * z;
    float bend = sin(.84 * z + travel * .57 + seed * 5.) - sin(travel * .57 + seed * 5.);
    x += .064 * bend;
    vec2 uv = vec2(x, z + travel);
    vec2 blocks = textureLod(uFlightNoise, uv * vec2(.15,.024) + seed, 0.).rg;
    vec2 lanes = textureLod(uFlightNoise, uv * vec2(.50,.010) + seed, 0.).rg;
    // Filter distant lights before the projected spacing drops below a pixel.
    float spacing = z * (1. + abs(p.x) / max(p.y,.035)) * 112. / uSize.y;
    float detail = 1. - smoothstep(.52, 2.4, spacing);
    float distanceFade = smoothstep(.03,.16,p.y);
    vec3 copper = vec3(1.,.51,.17);
    vec3 ice = vec3(.22,.71,1.);
    vec3 lights = mix(copper,ice,smoothstep(.57,.84,blocks.y));
    float lit = smoothstep(.29,.83,blocks.x);
    float highlights = mix(.23, smoothstep(.50,.98,lanes.r), detail);
    vec3 field = lights * (.06 + 2.4 * highlights * highlights) * lit;
    float gap = abs(x) - .16;
    float line = abs(gap + .009 * sin(uv.y * 3.));
    float rush = .5 + .5 * lanes.g;
    vec3 rail = mix(ice,copper,smoothstep(-.01,.01,x));
    field += rail * rush * (1.55 * exp(-line * 205.) + .42 * exp(-line * 32.));
    field *= .15 + .85 * smoothstep(-.09,-.01,gap);
    return field * distanceFade;
}

// Both directions share the same landscape. Only the dive goes past 1,
// opening the street once play begins. The return runs from 1 down to 0.
vec4 horizon(vec3 ground, vec2 ray, float seed) {
    float clearing = max(0., uApproach - 1.);
    float lift = smoothstep(.56,.86,uApproach);
    float level = smoothstep(.56,1.,uApproach);
    float roll = (.18 + .06 * seed) * (1. - level);
    vec2 p = mat2(cos(roll),-sin(roll),sin(roll),cos(roll)) * ray;
    p.y += .29 * (1. - level);
    float speed = min(uApproach,1.) - .41 + .18 * clearing;
    float trail = streaks(ray,speed * 2.9,seed) * smoothstep(.41,.55,uApproach);
    vec3 lamps = vec3(1.95,1.12,.42) * trail;
    if (uApproach <= .56) return vec4(ground + lamps,1.);

    float edge = abs(p.y) + .14 * abs(p.x);
    float opening = 1.55 * clearing;
    float alpha = 1. - smoothstep(-.13,.14,opening - edge);
    alpha = mix(1.,alpha,smoothstep(0.,.20,clearing)) * (1. - smoothstep(.48,1.,clearing));
    if (alpha <= 0.) return vec4(0.);

    float travel = 9. * speed * speed;
    float altitude = .41 - .22 * level;
    float dawn = smoothstep(.69,1.,uApproach);
    vec3 night = vec3(.006,.024,.062);
    vec3 sky = night + vec3(.028,.16,.34) * exp(-abs(p.y) * 5.);
    float star = stars(p * 24. + seed, 21.);
    sky += vec3(.46,.69,1.) * star * smoothstep(.055,.33,-p.y);
    vec3 view = sky;
    if (p.y > 0.) {
        view = night + lightField(p,altitude,travel,seed);
    }
    // Two distant ridges catch the last rim of daylight. Preserve an
    // opening straight ahead and pull the nearest silhouette out faster.
    float reach = smoothstep(.015,.44,abs(p.x));
    float crest = .036 * reach;
    vec2 ridgeUV = vec2(p.x * (.022 - .004 * level),seed);
    vec2 peaks = textureLod(uFlightNoise,ridgeUV + .5,0.).rg;
    peaks += .31 * textureLod(uFlightNoise,ridgeUV * 4.7,0.).rg;
    peaks += .09 * textureLod(uFlightNoise,ridgeUV * 19.,0.).rg;
    float farEdge = p.y + crest * (1. + 2.1 * peaks.x);
    float nearEdge = p.y + crest * (1.3 * peaks.y);
    float farHill = smoothstep(-.003, .002, farEdge);
    float nearHill = smoothstep(-.002, .002, nearEdge);
    float d = length(p * vec2(.93,1.35));
    vec3 sunset = vec3(1.,.47,.13);
    vec3 amber = sunset * (.25 + .52 * dawn) * exp(-d * 5.);
    view += vec3(.08,.31,.52) * exp(-abs(p.y) * 11.) + amber;
    view += sunset * .68 * exp(-abs(p.y) * 41. - abs(p.x) * 1.5);
    view = mix(view, night + vec3(.11,.18,.27) + .68 * amber, farHill * (1. - nearHill));
    view = mix(view, night + .15 * amber, nearHill * (1. - smoothstep(.0,.08,p.y)));
    view += vec3(.32,.43,.65) * exp(-abs(farEdge) * 135.) * .25;
    view += vec3(1.,.45,.11) * exp(-d * 10.) * (.68 + .86 * dawn);
    view += vec3(1.,.71,.36) * (exp(-abs(p.y)*320. - abs(p.x)*4.) + .98 * exp(-d * 26.));
    // Keep a small, bright core without washing out the valley.
    vec3 highlights = max(view - .82, 0.);
    view -= highlights * highlights / (.21 + highlights);
    view += lamps * (.23 + .77 * (1. - level));
    view += .006 * (hash(screen * uSize) - .5);
    return vec4(min(vec3(1.),mix(ground + lamps,view,lift)) * alpha,alpha);
}

vec4 flyThroughAir(vec3 ground, vec2 ds, float height) {
    float limb = exp(-abs(height) * 12.);
    float sun = exp(-length(ds) * 4.7);
    ground += vec3(1.,.51,.19) * (sun * (.47 + limb * .4) + .52 * exp(-abs(ds.y) * 430. - 4. * abs(ds.x)));
    ground += vec3(.24,.62,1.) * limb * .17;
    if (uApproach < .41) return vec4(ground, 1.);

    float aspect = uSize.x / uSize.y;
    vec2 ray = (screen - vec2(.5,.47)) * vec2(aspect,1.) / clamp(sqrt(aspect),.69,1.35);
    return horizon(ground,ray,fract(uRound * .618034));
}
