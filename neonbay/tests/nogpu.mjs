// Muss vor harness.mjs geladen werden: Headless-Chrome kann nur mit Software-Zeichnen Videos aufnehmen
process.env.NOGPU = process.env.NOGPU || '1';
