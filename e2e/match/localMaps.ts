// Only the Nuxt "matchfixture" build resolves #maps-provider here. The real
// map owner, pin listeners, submit controls and result views run as usual.
import { projectedArc } from "../../app/runtime/geodesic";
type Point = { lat: number; lng: number };
const latLng = (point: Point) => ({ lat: () => point.lat, lng: () => point.lng });
type Listener = (event?: unknown) => void;

class Surface {
    listeners = new Map<string, Set<Listener>>();
    addListener(type: string, callback: Listener) {
        const listeners = this.listeners.get(type) ?? new Set<Listener>();
        this.listeners.set(type, listeners);
        listeners.add(callback);
        return { remove: () => listeners.delete(callback) };
    }
    emit(type: string, event?: unknown) {
        this.listeners.get(type)?.forEach((callback) => callback(event));
    }
    unbindAll() {
        this.listeners.clear();
    }
}

class Atlas extends Surface {
    center: Point = { lat: 0, lng: 0 };
    zoom = 2;
    readonly projection = document.createElement("div");
    private readonly clicks = new AbortController();
    constructor(public host: HTMLElement) {
        super();
        host.dataset.fixtureAtlas = "true";
        // Pins and pointer coordinates share the same 2:1 plane, including after a rotation.
        host.style.containerType = "size";
        host.style.background = "#0b2839";
        this.projection.dataset.fixtureWorld = "true";
        this.projection.style.cssText = `
            position: absolute; inset: 0; margin: auto;
            width: min(100cqw, 200cqh); height: min(50cqw, 100cqh);
            background: url("/globe/natural-earth-land.svg") center / contain no-repeat;
        `;
        host.append(this.projection);
        this.projection.addEventListener(
            "click",
            (event) => {
                const box = this.projection.getBoundingClientRect();
                // A coarse coordinate grid gives the same pin at different viewport sizes.
                const lat = 2 * Math.round((90 - (180 * (event.clientY - box.top)) / box.height) / 2);
                const lng = 5 * Math.round((((event.clientX - box.left) / box.width) * 360 - 180) / 5);
                this.emit("click", { latLng: latLng({ lat, lng }) });
            },
            { signal: this.clicks.signal }
        );
    }
    override unbindAll() {
        this.clicks.abort();
        this.projection.remove();
        this.host.style.removeProperty("container-type");
        this.host.style.removeProperty("background");
        delete this.host.dataset.fixtureAtlas;
        delete this.host.dataset.fixtureCamera;
        super.unbindAll();
    }
    moveCamera({ center, zoom }: { center: Point; zoom: number }) {
        this.center = center;
        this.zoom = zoom;
        this.host.dataset.fixtureCamera = JSON.stringify({ center, zoom });
    }
    setCenter(point: Point) {
        this.moveCamera({ center: point, zoom: this.zoom });
    }
    getCenter() {
        return this.center;
    }
    setZoom(value: number) {
        this.moveCamera({ center: this.center, zoom: value });
    }
    getZoom() {
        return this.zoom;
    }
    setOptions() {}
    fitBounds() {
        queueMicrotask(() => this.emit("idle"));
    }
}

class Panorama extends Surface {
    position: Point;
    constructor(host: HTMLElement, options: { position: Point }) {
        super();
        this.position = options.position;
        host.style.background = 'url("/images/emerald-lake.webp") center / cover';
    }
    getStatus() {
        return "OK";
    }
    getPosition() {
        return latLng(this.position);
    }
    setPosition(point: Point) {
        this.position = point;
        this.emit("status_changed");
    }
    setVisible() {}
    setPov() {}
    setZoom() {}
}

class Pin {
    content: HTMLElement;
    private point: Point;
    constructor(options: { position: Point; content: HTMLElement; title: string }) {
        this.content = options.content;
        this.content.title = options.title;
        this.point = options.position;
        this.content.style.cssText += ";position:absolute;pointer-events:none;transform:translate(-50%,-100%)";
        this.position = this.point;
    }
    set position(point: Point) {
        this.point = point;
        this.content.style.left = ((point.lng + 180) / 360) * 100 + "%";
        this.content.style.top = ((90 - point.lat) / 180) * 100 + "%";
    }
    get position() {
        return this.point;
    }
    set map(map: Atlas | null) {
        if (map) map.projection.append(this.content);
        else this.content.remove();
    }
}

const libraries = { maps: { Map: Atlas }, streetView: { StreetViewPanorama: Panorama }, marker: { AdvancedMarkerElement: Pin } };
const maps = {
    importLibrary: (name: keyof typeof libraries) => Promise.resolve(libraries[name]),
    StreetViewStatus: { OK: "OK" },
    Polyline: class {
        private readonly layer = document.createElementNS("http://www.w3.org/2000/svg", "svg");
        private readonly line = document.createElementNS("http://www.w3.org/2000/svg", "path");
        constructor(options: { path: [Point, Point]; icons: { icon: { strokeColor: string; scale: number } }[] }) {
            this.layer.setAttribute("viewBox", "0 0 360 180");
            this.layer.style.cssText = "position:absolute;inset:0;width:100%;height:100%;pointer-events:none";
            this.line.setAttribute("fill", "none");
            this.line.setAttribute("stroke", options.icons[0].icon.strokeColor);
            this.line.setAttribute("stroke-width", String(options.icons[0].icon.scale * 1.65));
            this.line.setAttribute("stroke-dasharray", "4 5");
            this.line.setAttribute("vector-effect", "non-scaling-stroke");
            this.layer.append(this.line);
            this.setPath(options.path);
        }
        setPath([from, to]: [Point, Point]) {
            this.line.setAttribute(
                "d",
                projectedArc(from, to, ({ lng, lat }) => ({ x: lng + 180, y: 90 - lat }), 360)
            );
        }
        setMap(map: Atlas | null) {
            if (map) map.projection.prepend(this.layer);
            else this.layer.remove();
        }
    },
    event: {
        clearListeners: (surface: Surface, type: string) => surface.listeners.delete(type),
        clearInstanceListeners: (surface: Surface) => surface.unbindAll(),
        trigger: (surface: Surface, type: string) => surface.emit(type),
        addListenerOnce(surface: Surface, type: string, callback: Listener) {
            const listener = surface.addListener(type, () => {
                listener.remove();
                callback();
            });
            return listener;
        },
    },
};

export const mapsConfigured = (_key: string) => true;
export const createMapsLoader = (_onAuthFailure: () => void) => ({
    install(_key: string) {},
    async load() {
        Object.assign(window, { google: { maps } });
    },
    dispose() {},
});
