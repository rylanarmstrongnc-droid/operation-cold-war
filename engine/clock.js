// Operation Cold War — 4x Simulation Clock
// 1 real hour = 4 in-game hours (1 in-game day = 6 real hours)

export const TIME_SCALE = 4; // 4 in-game hours per 1 real hour
export const GAME_HOURS_PER_DAY = 24;
export const REAL_MS_PER_REAL_HOUR = 3_600_000;
export const REAL_MS_PER_GAME_HOUR = REAL_MS_PER_REAL_HOUR / TIME_SCALE; // 900,000 ms (15 real minutes)
export const REAL_MS_PER_GAME_DAY = REAL_MS_PER_GAME_HOUR * GAME_HOURS_PER_DAY; // 21,600,000 ms (6 real hours)

export class SimulationClock {
  constructor(options = {}) {
    this.elapsedGameHours = Number.isFinite(options.elapsedGameHours) ? options.elapsedGameHours : 0;
    this.paused = Boolean(options.paused);
    this.speedMultiplier = Number.isFinite(options.speedMultiplier) && options.speedMultiplier > 0
      ? options.speedMultiplier
      : 1;
    this.tickCount = Number.isInteger(options.tickCount) ? options.tickCount : 0;
    this.lastProcessedWholeHour = Number.isInteger(options.lastProcessedWholeHour)
      ? options.lastProcessedWholeHour
      : Math.floor(this.elapsedGameHours);
    this.lastProcessedDay = Number.isInteger(options.lastProcessedDay)
      ? options.lastProcessedDay
      : this.getDay();

    this._hourHooks = new Set();
    this._dayHooks = new Set();
  }

  getDay() {
    return Math.floor(this.elapsedGameHours / GAME_HOURS_PER_DAY) + 1;
  }

  getHour() {
    return Math.floor(this.elapsedGameHours) % GAME_HOURS_PER_DAY;
  }

  getMinute() {
    const frac = this.elapsedGameHours - Math.floor(this.elapsedGameHours);
    return Math.floor(frac * 60);
  }

  getSnapshot() {
    return {
      elapsedGameHours: this.elapsedGameHours,
      day: this.getDay(),
      hour: this.getHour(),
      minute: this.getMinute(),
      paused: this.paused,
      speedMultiplier: this.speedMultiplier,
      timeScale: TIME_SCALE,
      effectiveTimeScale: TIME_SCALE * this.speedMultiplier,
      tickCount: this.tickCount,
      formatted: `Day ${this.getDay()}, ${String(this.getHour()).padStart(2, '0')}:${String(this.getMinute()).padStart(2, '0')}`,
    };
  }

  pause() {
    this.paused = true;
    return this.paused;
  }

  resume() {
    this.paused = false;
    return this.paused;
  }

  setSpeedMultiplier(multiplier) {
    if (!Number.isFinite(multiplier) || multiplier <= 0) {
      throw new Error('speedMultiplier must be a positive finite number');
    }
    this.speedMultiplier = multiplier;
    return this.speedMultiplier;
  }

  onHour(fn) {
    this._hourHooks.add(fn);
    return () => this._hourHooks.delete(fn);
  }

  onDay(fn) {
    this._dayHooks.add(fn);
    return () => this._dayHooks.delete(fn);
  }

  /**
   * Advance clock by real milliseconds (scaled by TIME_SCALE * speedMultiplier).
   * Respects paused state unless options.ignorePause === true.
   */
  advanceByRealMs(realMs, options = {}) {
    if (!Number.isFinite(realMs) || realMs < 0) {
      throw new Error('realMs must be a non-negative finite number');
    }
    if (this.paused && !options.ignorePause) {
      return {
        hoursDelta: 0,
        hourlyTicks: 0,
        dailyTicks: 0,
        day: this.getDay(),
        hour: this.getHour(),
        paused: true,
      };
    }
    const gameHours = (realMs / REAL_MS_PER_GAME_HOUR) * this.speedMultiplier;
    return this.advanceByGameHours(gameHours, { ignorePause: true });
  }

  /**
   * Deterministic advancement by exact in-game hours (ideal for simulations & tests).
   */
  advanceByGameHours(gameHours, options = {}) {
    if (!Number.isFinite(gameHours) || gameHours < 0) {
      throw new Error('gameHours must be a non-negative finite number');
    }
    if (this.paused && !options.ignorePause) {
      return {
        hoursDelta: 0,
        hourlyTicks: 0,
        dailyTicks: 0,
        day: this.getDay(),
        hour: this.getHour(),
        paused: true,
      };
    }

    this.elapsedGameHours += gameHours;
    this.tickCount += 1;

    const currentWholeHour = Math.floor(this.elapsedGameHours + 1e-9);
    let hourlyTicks = 0;
    let dailyTicks = 0;

    while (this.lastProcessedWholeHour < currentWholeHour) {
      this.lastProcessedWholeHour += 1;
      hourlyTicks += 1;
      const tickDay = Math.floor(this.lastProcessedWholeHour / GAME_HOURS_PER_DAY) + 1;
      const tickHour = this.lastProcessedWholeHour % GAME_HOURS_PER_DAY;

      for (const fn of this._hourHooks) {
        fn({ totalHour: this.lastProcessedWholeHour, day: tickDay, hour: tickHour });
      }

      if (tickDay > this.lastProcessedDay) {
        this.lastProcessedDay = tickDay;
        dailyTicks += 1;
        for (const fn of this._dayHooks) {
          fn({ day: tickDay, totalHour: this.lastProcessedWholeHour });
        }
      }
    }

    return {
      hoursDelta: gameHours,
      hourlyTicks,
      dailyTicks,
      day: this.getDay(),
      hour: this.getHour(),
      paused: this.paused,
    };
  }

  fastForwardDays(days, options = {}) {
    if (!Number.isFinite(days) || days < 0) {
      throw new Error('days must be a non-negative finite number');
    }
    return this.advanceByGameHours(days * GAME_HOURS_PER_DAY, { ignorePause: options.ignorePause ?? true });
  }

  serialize() {
    return {
      elapsedGameHours: this.elapsedGameHours,
      paused: this.paused,
      speedMultiplier: this.speedMultiplier,
      tickCount: this.tickCount,
      lastProcessedWholeHour: this.lastProcessedWholeHour,
      lastProcessedDay: this.lastProcessedDay,
    };
  }

  static deserialize(data = {}) {
    return new SimulationClock(data);
  }
}
