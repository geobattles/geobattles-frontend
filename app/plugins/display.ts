import { createDisplay } from "~/runtime/display";

// Named before game-runtime.client.ts: motion owners read $display during setup.
export default defineNuxtPlugin((app) => {
    const { mount, dispose, ...display } = createDisplay();
    if (import.meta.client) {
        mount();
        app.vueApp.onUnmount(dispose);
        if (import.meta.hot) import.meta.hot.dispose(dispose);
    }
    return { provide: { display } };
});
