import fragment from "./earth.glsl?raw";
import { lightTiles, type Camera, type Frame, type Stop } from "./projection";

// The fragment shader renders a sphere analytically, so the only geometry
// needed is one triangle covering the viewport.
const vertex = `#version 300 es
out vec2 screen;
void main() {
    vec2 p = vec2(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1.);
    screen = .5 + .5 * vec2(p.x, -p.y);
    gl_Position = vec4(p, 0., 1.);
}`;

export function createEarth(canvas: HTMLCanvasElement) {
    const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, depth: false, powerPreference: "low-power" });
    if (!gl) return null;
    const maxTexture = gl.getParameter(gl.MAX_TEXTURE_SIZE) as number;
    if (maxTexture < 4096) return null;
    const context = gl;
    const filter = gl.getExtension("EXT_texture_filter_anisotropic");
    const anisotropy = filter ? Math.min(4, gl.getParameter(filter.MAX_TEXTURE_MAX_ANISOTROPY_EXT) as number) : 1;
    const program = gl.createProgram();
    const night = gl.createTexture();
    const terrain = gl.createTexture();
    const clouds = gl.createTexture();
    const lights = gl.createTexture();
    const pillars = gl.createTexture();
    const controller = new AbortController();
    let tileRequest: AbortController | undefined;
    let activeTile: Stop["lights"] | undefined;
    let tileStart: number | undefined;

    function dispose() {
        controller.abort();
        tileRequest?.abort();
        context.deleteTexture(night);
        context.deleteTexture(terrain);
        context.deleteTexture(clouds);
        context.deleteTexture(lights);
        context.deleteTexture(pillars);
        context.useProgram(null);
        context.deleteProgram(program);
    }

    function compile(type: number, source: string) {
        const shader = context.createShader(type);
        if (!shader) throw new Error("Cannot create orbit shader");
        context.shaderSource(shader, source);
        context.compileShader(shader);
        context.attachShader(program, shader);
        context.deleteShader(shader);
    }

    try {
        compile(gl.VERTEX_SHADER, vertex);
        compile(gl.FRAGMENT_SHADER, fragment);
        gl.linkProgram(program);
        if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error("Cannot link orbit shaders");
    } catch {
        dispose();
        return null;
    }
    gl.useProgram(program);
    const locations = {
        size: gl.getUniformLocation(program, "uSize"),
        center: gl.getUniformLocation(program, "uCenter"),
        eye: gl.getUniformLocation(program, "uEye"),
        radius: gl.getUniformLocation(program, "uRadius"),
        roll: gl.getUniformLocation(program, "uRoll"),
        time: gl.getUniformLocation(program, "uTime"),
        terrain: gl.getUniformLocation(program, "uTerrain"),
        hasTerrain: gl.getUniformLocation(program, "uHasTerrain"),
        clouds: gl.getUniformLocation(program, "uClouds"),
        cloudCover: gl.getUniformLocation(program, "uCloudCover"),
        lights: gl.getUniformLocation(program, "uLights"),
        lightOrigin: gl.getUniformLocation(program, "uLightOrigin"),
        lightMix: gl.getUniformLocation(program, "uLightMix"),
        pillars: gl.getUniformLocation(program, "uPillars"),
        hasPillars: gl.getUniformLocation(program, "uHasPillars"),
    };
    let ratio = 1;

    async function upload(name: string, texture: WebGLTexture, unit: number, signal = controller.signal) {
        const response = await fetch(`/globe/${name}.webp`, { signal });
        if (!response.ok) throw new Error("Orbit texture unavailable");
        const image = await createImageBitmap(await response.blob());
        try {
            signal.throwIfAborted();
            context.activeTexture(unit);
            context.bindTexture(context.TEXTURE_2D, texture);
            context.texParameteri(context.TEXTURE_2D, context.TEXTURE_WRAP_T, context.CLAMP_TO_EDGE);
            if (filter && texture === lights) {
                // Preserve fine east-west detail where the sphere recedes.
                context.texParameterf(context.TEXTURE_2D, filter.TEXTURE_MAX_ANISOTROPY_EXT, anisotropy);
            }
            // Only the nebula needs color. Keep one byte per texel for the Earth layers.
            context.texParameteri(context.TEXTURE_2D, context.TEXTURE_MIN_FILTER, context.LINEAR_MIPMAP_LINEAR);
            if (texture === pillars) context.texImage2D(context.TEXTURE_2D, 0, context.RGBA8, context.RGBA, context.UNSIGNED_BYTE, image);
            else context.texImage2D(context.TEXTURE_2D, 0, context.R8, context.RED, context.UNSIGNED_BYTE, image);
            context.generateMipmap(context.TEXTURE_2D);
            if (context.getError() !== context.NO_ERROR) throw new Error("Cannot upload orbit texture");
            if (unit === context.TEXTURE1) {
                context.uniform1i(locations.terrain, 1);
                context.uniform1f(locations.hasTerrain, 1);
            }
            if (unit === context.TEXTURE2) {
                context.uniform1i(locations.clouds, 2);
                context.uniform1f(locations.cloudCover, 1);
            }
            if (unit === context.TEXTURE4) {
                context.uniform1i(locations.pillars, 4);
                context.uniform1f(locations.hasPillars, 1);
            }
        } finally {
            image.close();
        }
    }

    // Keep just one regional layer resident. The world texture covers flights,
    // slow networks and devices that cannot allocate the extra texture.
    async function loadLights(region: Stop["lights"]) {
        tileRequest?.abort();
        if (activeTile === region) return;
        tileRequest = new AbortController();
        const { signal } = tileRequest;
        const compact = Math.min(canvas.clientWidth, canvas.clientHeight) <= 560;
        const name = `lights-${region}${compact ? "-small" : ""}`;
        await upload(name, lights, context.TEXTURE3, signal);
        signal.throwIfAborted();
        const { west, north } = lightTiles[region];
        context.uniform1i(locations.lights, 3);
        context.uniform2f(locations.lightOrigin, (west + 180) / 360, (90 - north) / 180);
        activeTile = region;
        tileStart = undefined;
    }

    function resize(frame: Frame, budget: number) {
        const compact = Math.min(frame.width, frame.height) <= 560;
        const pixelLimit = compact ? Math.min(budget, 2_000_000) : budget;
        ratio = Math.min(window.devicePixelRatio || 1, compact ? 2.5 : 2, Math.sqrt(pixelLimit / (frame.width * frame.height)));
        const width = Math.round(frame.width * ratio);
        const height = Math.round(frame.height * ratio);
        if (canvas.width === width && canvas.height === height) return;
        canvas.width = width;
        canvas.height = height;
        context.viewport(0, 0, width, height);
    }

    function draw(camera: Camera, time: number, frozen: boolean) {
        const fade = 0.45;
        if (frozen) tileStart = time - fade;
        tileStart ??= time;
        const detail = Math.min(1, (time - tileStart) / fade);
        context.uniform1f(locations.lightMix, activeTile ? detail : 0);
        context.uniform2f(locations.size, camera.width * ratio, camera.height * ratio);
        context.uniform2f(locations.center, camera.cx * ratio, camera.cy * ratio);
        context.uniform2f(locations.eye, camera.lng, camera.lat);
        context.uniform1f(locations.radius, camera.radius * ratio);
        context.uniform1f(locations.roll, camera.roll);
        context.uniform1f(locations.time, time);
        context.drawArrays(context.TRIANGLES, 0, 3);
    }

    return {
        loadNight: () => upload("night-4096", night, gl.TEXTURE0),
        loadLights,
        loadPillars: () => upload("pillars", pillars, gl.TEXTURE4),
        loadTerrain: () => upload("relief-4096", terrain, gl.TEXTURE1),
        loadClouds: () => upload("clouds-1536", clouds, gl.TEXTURE2),
        resize,
        draw,
        dispose,
    };
}
