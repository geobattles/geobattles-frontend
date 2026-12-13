uniform sampler2D uVapor;

// Two depth slices packed in RG give continuous 3D noise with one fetch.
float vapor(vec3 p) {
    vec3 cell = floor(p);
    vec3 f = fract(p);
    f = f * f * (3. - 2. * f);
    vec2 uv = cell.xy + vec2(37.,17.) * cell.z + f.xy + .5;
    vec2 slices = textureLod(uVapor, uv / 256., 0.).rg;
    return mix(slices.x, slices.y, f.z);
}

float billows(vec3 p) {
    // Different wind shears at each scale break up the edges of the banks.
    float n = .54 * vapor(p);
    p = p.yzx * 2.07 + 13.3;
    n += .26 * vapor(p);
    p = p.zxy * 2.19 - 8.7;
    n += .13 * vapor(p);
    return n + .07 * vapor(2.4 * p);
}

vec4 flyThroughAir(vec3 ground, vec2 ds, float height) {
    float limb = exp(-abs(height) * 12.);
    float sun = exp(-length(ds) * 4.7);
    ground += vec3(1.,.51,.19) * (sun * (.47 + limb * .4) + .52 * exp(-abs(ds.y) * 430. - 4. * abs(ds.x)));
    ground += vec3(.24,.62,1.) * limb * .17;
    if (uApproach < .43) return vec4(ground, 1.);

    float entry = smoothstep(.43, .97, uApproach);
    float clearing = max(uApproach - 1., 0.);
    vec2 ray = (screen - vec2(.5,.47)) * uSize / uSize.y;
    float bank = .23 * (1.-entry);
    ray = mat2(cos(bank),-sin(bank),sin(bank),cos(bank)) * ray;
    float halo = exp(-1.85 * length(ray - vec2(.39,-.31)));
    float travel = (uApproach - .43) * 8.4 - 7. * clearing;

    // Integrate the cloud front to back. Light falls from the same side as
    // the solar rim. Near wisps move faster across the eye than distant ones.
    vec3 light = vec3(.47,-.61,.12);
    vec3 scattering = vec3(0.);
    float through = 1.;
    float pockets = 0.;
    for (int i=0; i<7; ++i) {
        float plane = float(i) / 6.;
        float depth = .68 + 1.94 * plane;
        vec3 p = vec3(ray * depth * 2.5, depth + travel);
        p.xy += vec2(6.7 + .28 * travel, 2.2 - .09 * travel);
        p.x += sign(ray.x) * smoothstep(.0,.32,abs(ray.x)) * (-.55 * clearing);
        float body = billows(p);
        float wet = body + .11 * min(1.,length(ray)*1.6) + .22 * entry;
        float density = smoothstep(.44,.91,wet) * entry;
        float diffuse = clamp(.54 + 2.35 * (body - vapor(p + light)), 0., 1.);
        vec3 tint = mix(vec3(.20,.32,.49),vec3(.80,.89,1.),diffuse);
        tint += vec3(1.,.57,.22) * halo * (.22 + .38 * diffuse);
        float weight = through * density * .74;
        scattering += tint * weight;
        pockets += weight * (body - .51);
        through -= weight;
    }
    vec3 glow = vec3(.55,.72,.90) + halo * vec3(.63,.32,.14);
    vec3 view = scattering + through * mix(ground, glow, smoothstep(.19,.89,entry));
    view = mix(view, glow, .16 * entry);
    view += .006 * (hash(screen * uSize) - .5);

    // Stay opaque until the server countdown has elapsed. A broad gap in
    // the billows then opens onto the actual panorama, with the edges last.
    float radius = length((screen - vec2(.5,.47)) * vec2(1.34,1.08));
    float edge = radius + pockets * .86;
    float opening = 1.44 * pow(clearing, .71);
    float alpha = (1. - smoothstep(-.19,.25,opening - edge)) * (1. - smoothstep(.5,1.,clearing));
    alpha = mix(1.,alpha,smoothstep(0.,.16,clearing));
    return vec4(min(vec3(1.),view) * alpha,alpha);
}
