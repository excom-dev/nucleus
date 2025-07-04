type Fn = (args: any[]) => any;
export type DependencyName = string;
export type DependencyValue = any;
export type Effect = readonly [readonly DependencyName[], Fn];
export type EffectEntries = readonly Effect[];

export class BatchManager {
  isLocked: boolean = false;
  effects: EffectEntries = [];
  queuedEffects: EffectEntries = [];
  notifs: Record<DependencyName, DependencyValue> = {};

  constructor(effects: EffectEntries = []) {
    this.effects = effects;
    this.notifs = {};
  }
  lock() {
    this.isLocked = true;
  }
  unlock() {
    if (this.isLocked) {
      this.isLocked = false;
      this.flushEffects();
    }
  }
  notify(dependencyName: DependencyName, dependencyValue: DependencyValue) {
    this.notifs[dependencyName] = dependencyValue;
    this.effects.forEach((effect) => {
      if (
        effect[0].includes(dependencyName) &&
        !this.queuedEffects.includes(effect)
      ) {
        this.queuedEffects.push(effect);
      }
    });
    if (!this.isLocked) {
      this.flushEffects();
    }
  }
  flushEffects() {
    while (this.queuedEffects.length > 0 && !this.isLocked) {
      const [dependencyNames, fn] = this.queuedEffects.shift();
      fn(dependencyNames.map((name) => this.notifs[name]));
    }
    if (this.queuedEffects.length === 0) {
      this.notifs = {};
    }
  }
}
