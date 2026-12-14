import type { Stop } from "./projection";

// West to east in each frame. The pin tip is a city, not a country centroid.
const regions: Omit<Stop, "answer">[] = [
    {
        lights: "europe",
        pins: [
            { country: "Spain", city: "Madrid", lat: 40.42, lng: -3.7, hint: "An inland capital on the Iberian Peninsula" },
            { country: "Italy", city: "Rome", lat: 41.9, lng: 12.5, hint: "A boot-shaped peninsula above Sicily" },
            { country: "Romania", city: "Bucharest", lat: 44.43, lng: 26.1, hint: "Just north of the Danube, near the Black Sea" },
        ],
    },
    {
        lights: "south-asia",
        pins: [
            { country: "Pakistan", city: "Karachi", lat: 24.86, lng: 67.01, hint: "The Arabian Sea, west of the Indus delta" },
            { country: "India", city: "Nagpur", lat: 21.15, lng: 79.09, hint: "Near the center of the subcontinent" },
            { country: "Myanmar", city: "Mandalay", lat: 21.98, lng: 96.09, hint: "East of the Bay of Bengal" },
        ],
    },
    {
        lights: "east-asia",
        pins: [
            { country: "China", city: "Xi’an", lat: 34.34, lng: 108.94, hint: "Inland, south of the Yellow River" },
            { country: "South Korea", city: "Busan", lat: 35.18, lng: 129.08, hint: "A peninsula facing the Korea Strait" },
            { country: "Japan", city: "Tokyo", lat: 35.68, lng: 139.69, hint: "An island chain in the Pacific" },
        ],
    },
    {
        lights: "caribbean",
        pins: [
            { country: "Mexico", city: "Veracruz", lat: 19.17, lng: -96.13, hint: "A port on the mainland, west of the Yucatán" },
            { country: "Cuba", city: "Havana", lat: 23.11, lng: -82.37, hint: "The largest Caribbean island" },
            { country: "Haiti", city: "Port-au-Prince", lat: 18.55, lng: -72.34, hint: "The western end of Hispaniola" },
        ],
    },
    {
        lights: "andes",
        pins: [
            { country: "Chile", city: "Concepción", lat: -36.83, lng: -73.05, hint: "The Pacific coastline west of the Andes" },
            { country: "Argentina", city: "Santa Rosa", lat: -36.62, lng: -64.28, hint: "Inland in the Pampas" },
            { country: "Uruguay", city: "Montevideo", lat: -34.91, lng: -56.16, hint: "The northern shore of the Río de la Plata" },
        ],
    },
    {
        lights: "europe",
        pins: [
            { country: "Morocco", city: "Fez", lat: 34.03, lng: -5.0, hint: "South of the Strait of Gibraltar" },
            { country: "Algeria", city: "Algiers", lat: 36.75, lng: 3.06, hint: "The Mediterranean coast of Africa’s largest country" },
            { country: "Tunisia", city: "Tunis", lat: 36.81, lng: 10.18, hint: "Across the strait from Sicily" },
        ],
    },
    {
        lights: "europe",
        pins: [
            { country: "Portugal", city: "Porto", lat: 41.15, lng: -8.61, hint: "The Atlantic coast of the Iberian Peninsula" },
            { country: "France", city: "Lyon", lat: 45.76, lng: 4.84, hint: "In the Rhône valley, west of the Alps" },
            { country: "Slovenia", city: "Ljubljana", lat: 46.06, lng: 14.51, hint: "Between Italy and Croatia, south of the Alps" },
        ],
    },
    {
        lights: "europe",
        pins: [
            { country: "Ireland", city: "Dublin", lat: 53.35, lng: -6.26, hint: "An island west of Great Britain" },
            { country: "Netherlands", city: "Amsterdam", lat: 52.37, lng: 4.9, hint: "A low-lying coast on the North Sea" },
            { country: "Poland", city: "Warsaw", lat: 52.23, lng: 21.01, hint: "East of Germany on the Vistula River" },
        ],
    },
    {
        lights: "europe",
        pins: [
            { country: "Greece", city: "Athens", lat: 37.98, lng: 23.73, hint: "The western side of the Aegean Sea" },
            { country: "Türkiye", city: "Ankara", lat: 39.93, lng: 32.86, hint: "On the Anatolian plateau" },
            { country: "Georgia", city: "Tbilisi", lat: 41.72, lng: 44.79, hint: "The Caucasus, east of the Black Sea" },
        ],
    },
    {
        lights: "andes",
        pins: [
            { country: "Peru", city: "Lima", lat: -12.05, lng: -77.04, hint: "A coastal capital on the Pacific, north of Chile" },
            { country: "Bolivia", city: "Santa Cruz", lat: -17.78, lng: -63.18, hint: "A landlocked country just east of the Andes" },
            { country: "Brazil", city: "Brasília", lat: -15.79, lng: -47.88, hint: "A planned capital south of the Amazon" },
        ],
    },
    {
        lights: "east-asia",
        pins: [
            { country: "Thailand", city: "Bangkok", lat: 13.76, lng: 100.5, hint: "A mainland kingdom west of Cambodia" },
            { country: "Vietnam", city: "Da Nang", lat: 16.05, lng: 108.2, hint: "The long, S-shaped coast east of Laos" },
            { country: "Philippines", city: "Manila", lat: 14.6, lng: 120.98, hint: "An archipelago south of Taiwan" },
        ],
    },
    {
        lights: "europe",
        pins: [
            { country: "Mauritania", city: "Nouakchott", lat: 18.07, lng: -15.96, hint: "The Atlantic coast north of Senegal" },
            { country: "Mali", city: "Timbuktu", lat: 16.77, lng: -3.0, hint: "Inland, near the northern bend of the Niger River" },
            { country: "Niger", city: "Agadez", lat: 16.97, lng: 7.99, hint: "A landlocked country north of Nigeria" },
        ],
    },
];

const questions = regions.flatMap((region) => ([0, 1, 2] as const).map((answer) => ({ ...region, answer })));
export const posterStop = questions[0]!;
const posterQuestions = questions.filter((question) => question.pins === posterStop.pins);
const country = (stop: Stop) => stop.pins[stop.answer].country;

// One question per region before revisiting it. Each pin gets a turn before
// the deck resets. Remember only the prompts shown, never the player's guesses.
export function createPracticeDeck(posterOnly = false) {
    const pool = posterOnly ? posterQuestions : questions;
    const key = posterOnly ? "gb:practice:poster" : "gb:practice:globe";
    let seen: string[] = [];
    try {
        const saved: unknown = JSON.parse(localStorage.getItem(key) ?? "[]");
        if (Array.isArray(saved) && saved.length <= pool.length && new Set(saved).size === saved.length) {
            seen = saved.filter((name) => pool.some((stop) => country(stop) === name));
        }
    } catch {
        // Storage is optional, including in private browsing.
    }

    return () => {
        const previous = pool.find((stop) => country(stop) === seen.at(-1));
        if (seen.length === pool.length) seen = [];
        const available = pool.filter((stop) => !seen.includes(country(stop)));
        const visits = (stop: Stop) => stop.pins.filter((pin) => seen.includes(pin.country)).length;
        const fewest = Math.min(...available.map(visits));
        const fresh = available.filter((stop) => visits(stop) === fewest);
        const different = fresh.filter((stop) => (posterOnly ? stop !== previous : stop.pins !== previous?.pins));
        const options = different.length ? different : fresh;
        const next = options[Math.floor(Math.random() * options.length)]!;
        seen.push(country(next));
        try {
            localStorage.setItem(key, JSON.stringify(seen));
        } catch {
            // Continue with the in-memory deck.
        }
        return next;
    };
}
