// Prints the anonymous totals: npm run stats
require('../js/strings.js');
require('../js/engine.js');
require('../js/count.js');
const { engine: E, count: { COUNTER, NAMESPACE } } = globalThis.MF;

async function read(key) {
    for (;;) {
        const response = await fetch(`${COUNTER}/get/${NAMESPACE}/${key}`);
        if (response.status === 404) return 0; // never counted
        if (response.ok) return (await response.json()).value;
        if (response.status !== 429) throw new Error(`${key}: ${response.status}`);
        await new Promise((resolve) => setTimeout(resolve, 10500)); // 30 requests per 10 seconds
    }
}

(async () => {
    const lengths = [];
    for (let minutes = E.MIN_MINUTES; minutes <= E.MAX_MINUTES; minutes += 5) lengths.push(minutes);
    const totals = async (event) => {
        const values = [];
        for (const minutes of lengths) values.push(await read(`${event}-${minutes}`));
        return { sessions: values.reduce((a, b) => a + b, 0), hours: Math.round(values.reduce((sum, n, i) => sum + n * lengths[i], 0) / 6) / 10 };
    };
    console.log('Visits           ', await read('open'));
    const tied = await totals('tied');
    const finished = await totals('finished');
    console.log('Tied             ', tied.sessions);
    console.log('Made it through  ', finished.sessions, `(${finished.hours} hours)`);
    console.log('Untied early     ', await read('untied'));
})();
