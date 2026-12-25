let context: AudioContext | null = null;

/** Two short notes, like an auto's horn. Only ever played on a press. */
export function honk(): void {
  if (typeof AudioContext === 'undefined') return;
  context ??= new AudioContext();
  void context.resume();
  for (const start of [0, 0.2]) {
    const at = context.currentTime + start;
    const volume = context.createGain();
    volume.gain.setValueAtTime(0.0001, at);
    volume.gain.exponentialRampToValueAtTime(0.07, at + 0.015);
    volume.gain.exponentialRampToValueAtTime(0.0001, at + 0.15);
    volume.connect(context.destination);
    for (const pitch of [392, 494]) {
      const tone = context.createOscillator();
      tone.type = 'square';
      tone.frequency.value = pitch;
      tone.connect(volume);
      tone.start(at);
      tone.stop(at + 0.16);
    }
  }
}
