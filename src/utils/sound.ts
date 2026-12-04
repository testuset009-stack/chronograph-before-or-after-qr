// 100% procedural web audio synth engine
// zero external audio files for instant load
import { SoundCue } from '../game/types';

class ChronoSound {
private ctx: AudioContext | null = null;
private muted = false;

// create or wake audio context on interaction
// browsers suspend audio until user gesture
private getCtx(): AudioContext | null {
if (this.muted || typeof window === 'undefined') {
return null;
}
if (!this.ctx) {
const AudioCtor =
window.AudioContext ||
(window as unknown as {
webkitAudioContext: typeof AudioContext;
}).webkitAudioContext;
if (!AudioCtor) return null;
this.ctx = new AudioCtor();
}
if (this.ctx.state === 'suspended') {
this.ctx.resume().catch(() => {});
}
return this.ctx;
}

public unlock(): void {
this.getCtx();
}

public setMuted(val: boolean): void {
this.muted = val;
}

// play single mechanical ratchet click
// called rapidly during odometer drum spin
public playRatchet(pitchFactor = 1): void {
const ctx = this.getCtx();
if (!ctx) return;
const now = ctx.currentTime;
const osc = ctx.createOscillator();
const gain = ctx.createGain();
osc.type = 'triangle';
osc.frequency.setValueAtTime(
900 * pitchFactor,
now
);
osc.frequency.exponentialRampToValueAtTime(
220 * pitchFactor,
now + 0.032
);
gain.gain.setValueAtTime(0.14, now);
gain.gain.exponentialRampToValueAtTime(
0.001,
now + 0.035
);
osc.connect(gain);
gain.connect(ctx.destination);
osc.start(now);
osc.stop(now + 0.038);
}

// play crisp slot selection click
// gives tactile mechanical feel on tv
public playSlot(): void {
const ctx = this.getCtx();
if (!ctx) return;
const now = ctx.currentTime;
const osc = ctx.createOscillator();
const gain = ctx.createGain();
osc.type = 'sine';
osc.frequency.setValueAtTime(520, now);
osc.frequency.exponentialRampToValueAtTime(760, now + 0.06);
gain.gain.setValueAtTime(0.12, now);
gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
osc.connect(gain);
gain.connect(ctx.destination);
osc.start(now);
osc.stop(now + 0.09);
}

// play urgent countdown tick in final 5s
// classic brass chronometer escapement pulse
public playTick(): void {
const ctx = this.getCtx();
if (!ctx) return;
const now = ctx.currentTime;
const osc = ctx.createOscillator();
const gain = ctx.createGain();
osc.type = 'square';
osc.frequency.setValueAtTime(1180, now);
gain.gain.setValueAtTime(0.07, now);
gain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
osc.connect(gain);
gain.connect(ctx.destination);
osc.start(now);
osc.stop(now + 0.05);
}

// play low gong when timer hits zero
// signals turn time expired clearly
public playTimeUp(): void {
const ctx = this.getCtx();
if (!ctx) return;
const now = ctx.currentTime;
[220, 165].forEach((freq, idx) => {
const osc = ctx.createOscillator();
const gain = ctx.createGain();
osc.type = 'sawtooth';
osc.frequency.setValueAtTime(freq, now + idx * 0.14);
gain.gain.setValueAtTime(0.14, now + idx * 0.14);
gain.gain.exponentialRampToValueAtTime(
0.001,
now + idx * 0.14 + 0.35
);
osc.connect(gain);
gain.connect(ctx.destination);
osc.start(now + idx * 0.14);
osc.stop(now + idx * 0.14 + 0.36);
});
}

// play warm rising brass triad on show start
// sets upbeat game-show energy
public playStart(): void {
const ctx = this.getCtx();
if (!ctx) return;
const now = ctx.currentTime;
[392, 493.88, 587.33].forEach((freq, idx) => {
const osc = ctx.createOscillator();
const gain = ctx.createGain();
osc.type = 'triangle';
const t = now + idx * 0.075;
osc.frequency.setValueAtTime(freq, t);
gain.gain.setValueAtTime(0.13, t);
gain.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
osc.connect(gain);
gain.connect(ctx.destination);
osc.start(t);
osc.stop(t + 0.27);
});
}

// play bright emerald-gold chord on correct hit
// layered major seventh arpeggio
public playWin(): void {
const ctx = this.getCtx();
if (!ctx) return;
const now = ctx.currentTime;
const notes = [523.25, 659.25, 783.99, 1046.5];
notes.forEach((freq, i) => {
const osc = ctx.createOscillator();
const gain = ctx.createGain();
osc.type = 'triangle';
const t = now + i * 0.065;
osc.frequency.setValueAtTime(freq, t);
gain.gain.setValueAtTime(0.16, t);
gain.gain.exponentialRampToValueAtTime(0.001, t + 0.48);
osc.connect(gain);
gain.connect(ctx.destination);
osc.start(t);
osc.stop(t + 0.5);
});
}

// play grand fanfare on 5-of-5 jackpot or finale
// full ascending octave celebration
public playJackpot(): void {
const ctx = this.getCtx();
if (!ctx) return;
const now = ctx.currentTime;
const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5];
notes.forEach((freq, i) => {
const osc = ctx.createOscillator();
const gain = ctx.createGain();
osc.type = 'triangle';
const t = now + i * 0.085;
osc.frequency.setValueAtTime(freq, t);
gain.gain.setValueAtTime(0.18, t);
gain.gain.exponentialRampToValueAtTime(0.001, t + 0.65);
osc.connect(gain);
gain.connect(ctx.destination);
osc.start(t);
osc.stop(t + 0.68);
});
}

// play heavy electric discharge when team misses
// descending detuned sawtooth plus noise crackle
public playLoss(): void {
const ctx = this.getCtx();
if (!ctx) return;
const now = ctx.currentTime;
[196, 185].forEach((startFreq) => {
const osc = ctx.createOscillator();
const gain = ctx.createGain();
osc.type = 'sawtooth';
osc.frequency.setValueAtTime(startFreq, now);
osc.frequency.exponentialRampToValueAtTime(
62,
now + 0.55
);
gain.gain.setValueAtTime(0.14, now);
gain.gain.exponentialRampToValueAtTime(
0.001,
now + 0.58
);
osc.connect(gain);
gain.connect(ctx.destination);
osc.start(now);
osc.stop(now + 0.6);
});
}

// play heavy vault lock clunk when banking safe
// two crisp metallic tones + golden shimmer
public playBank(): void {
const ctx = this.getCtx();
if (!ctx) return;
const now = ctx.currentTime;
[330, 660, 990].forEach((freq, i) => {
const osc = ctx.createOscillator();
const gain = ctx.createGain();
osc.type = i === 0 ? 'square' : 'sine';
const t = now + i * 0.08;
osc.frequency.setValueAtTime(freq, t);
gain.gain.setValueAtTime(i === 0 ? 0.08 : 0.14, t);
gain.gain.exponentialRampToValueAtTime(0.001, t + 0.32);
osc.connect(gain);
gain.connect(ctx.destination);
osc.start(t);
osc.stop(t + 0.35);
});
}

// gentle two-tone attention chime for afk warning
// alerts player without harsh alarm buzz
public playAfk(): void {
const ctx = this.getCtx();
if (!ctx) return;
const now = ctx.currentTime;
[660, 523.25].forEach((freq, i) => {
const osc = ctx.createOscillator();
const gain = ctx.createGain();
osc.type = 'triangle';
const t = now + i * 0.14;
osc.frequency.setValueAtTime(freq, t);
gain.gain.setValueAtTime(0.14, t);
gain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
osc.connect(gain);
gain.connect(ctx.destination);
osc.start(t);
osc.stop(t + 0.24);
});
}

// map server sound cue to synth method
// skips none since odometer plays ratchet ticks directly
public playCue(cue: SoundCue): void {
if (cue === 'start') this.playStart();
else if (cue === 'slot') this.playSlot();
else if (cue === 'reveal') this.playRatchet(1.1);
else if (cue === 'win') this.playWin();
else if (cue === 'jackpot') this.playJackpot();
else if (cue === 'loss') this.playLoss();
else if (cue === 'timeup') this.playTimeUp();
else if (cue === 'bank') this.playBank();
else if (cue === 'tick') this.playTick();
else if (cue === 'afk') this.playAfk();
}
}

export const chronoSound = new ChronoSound();

