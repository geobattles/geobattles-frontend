import { createGameFeedback } from "~/runtime/gameFeedback";

export default defineNuxtPlugin((app) => {
    const { mount, dispose, ...feedback } = createGameFeedback();
    if (import.meta.client) {
        app.hook("app:mounted", mount);
        app.vueApp.onUnmount(dispose);
        if (import.meta.hot) import.meta.hot.dispose(dispose);
    }
    return { provide: { feedback } };
});
