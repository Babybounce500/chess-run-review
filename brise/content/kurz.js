// Kurzschreibweisen für Sprechzeilen in den Inhalten.
const who = (id) => (text) => ({ say: [id, text] });
export const J = who('joris'), BR = who('brodel'), F = who('fipsi'), M = who('marenna'), K = who('kiekser'), BA = who('barnaby'), N = who('nebelbart'), DE = who('dengel'), L = who('lady'), G = who('graete');
