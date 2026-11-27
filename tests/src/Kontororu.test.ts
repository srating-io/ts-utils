/* eslint-disable no-restricted-syntax */
import { jest } from '@jest/globals';
import { Kontororu, type KontororuListener } from '../../src/Kontororu.js';

describe('Kontororu', () => {
  describe('addEventListener()', () => {
    test('registers a listener that receives dispatched events', () => {
      const k = new Kontororu();
      const listener = jest.fn();

      k.addEventListener('ping', listener);
      k.dispatchEvent(new Event('ping'));

      expect(listener).toHaveBeenCalledTimes(1);
    });

    test('is chainable', () => {
      const k = new Kontororu();

      expect(k.addEventListener('ping', () => {})).toBe(k);
    });

    test('tracks the listener so getListeners() can report it', () => {
      const k = new Kontororu();
      const listener = () => {};

      k.addEventListener('ping', listener);

      expect(k.getListeners('ping')).toEqual([listener]);
    });

    test('keeps listener types separate', () => {
      const k = new Kontororu();
      const a = () => {};
      const b = () => {};

      k.addEventListener('one', a);
      k.addEventListener('two', b);

      expect(k.getListeners('one')).toEqual([a]);
      expect(k.getListeners('two')).toEqual([b]);
    });

    test('does not double-track a repeated registration', () => {
      // EventTarget ignores a repeated (type, listener) pair, so the
      // bookkeeping array must not record it twice either.
      const k = new Kontororu();
      const listener = jest.fn();

      k.addEventListener('ping', listener);
      k.addEventListener('ping', listener);

      expect(k.getListeners('ping')).toHaveLength(1);

      k.dispatchEvent(new Event('ping'));
      expect(listener).toHaveBeenCalledTimes(1);

      k.removeEventListener('ping', listener);
      expect(k.getListeners('ping')).toHaveLength(0);
    });

    test('supports several distinct listeners on one type', () => {
      const k = new Kontororu();
      const a = jest.fn();
      const b = jest.fn();

      k.addEventListener('ping', a);
      k.addEventListener('ping', b);
      k.dispatchEvent(new Event('ping'));

      expect(a).toHaveBeenCalledTimes(1);
      expect(b).toHaveBeenCalledTimes(1);
      expect(k.getListeners('ping')).toHaveLength(2);
    });
  });

  describe('removeEventListener()', () => {
    test('stops the listener from firing', () => {
      const k = new Kontororu();
      const listener = jest.fn();

      k.addEventListener('ping', listener);
      k.removeEventListener('ping', listener);
      k.dispatchEvent(new Event('ping'));

      expect(listener).not.toHaveBeenCalled();
    });

    test('drops the listener from the bookkeeping array', () => {
      const k = new Kontororu();
      const a = () => {};
      const b = () => {};

      k.addEventListener('ping', a);
      k.addEventListener('ping', b);
      k.removeEventListener('ping', a);

      expect(k.getListeners('ping')).toEqual([b]);
    });

    test('is chainable', () => {
      const k = new Kontororu();

      expect(k.removeEventListener('ping', () => {})).toBe(k);
    });

    test('is a no-op for an unknown type or listener', () => {
      const k = new Kontororu();

      expect(() => k.removeEventListener('nope', () => {})).not.toThrow();
    });
  });

  describe('removeAllEventListeners()', () => {
    test('removes every listener across every type', () => {
      // Removal rewrites the array being walked, so the loop iterates a copy.
      const k = new Kontororu();
      const a = jest.fn();
      const b = jest.fn();
      const c = jest.fn();

      k.addEventListener('one', a);
      k.addEventListener('one', b);
      k.addEventListener('two', c);

      k.removeAllEventListeners();

      k.dispatchEvent(new Event('one'));
      k.dispatchEvent(new Event('two'));

      expect(a).not.toHaveBeenCalled();
      expect(b).not.toHaveBeenCalled();
      expect(c).not.toHaveBeenCalled();
      expect(k.getListeners('one')).toHaveLength(0);
      expect(k.getListeners('two')).toHaveLength(0);
    });

    test('does not throw when there are no listeners', () => {
      const k = new Kontororu();

      expect(() => k.removeAllEventListeners()).not.toThrow();
    });
  });

  describe('getListeners()', () => {
    test('returns an empty array for an unknown type', () => {
      expect(new Kontororu().getListeners('nope')).toEqual([]);
    });

    test('returns a copy, so a caller cannot desynchronise the bookkeeping', () => {
      const k = new Kontororu();
      const listener = jest.fn();

      k.addEventListener('ping', listener);
      k.getListeners('ping').push(jest.fn());

      expect(k.getListeners('ping')).toEqual([listener]);
    });
  });

  describe('event type names', () => {
    test('handles __proto__ like any other type', () => {
      // On a plain object this key resolves to Object.prototype rather than to
      // an entry of its own, and the bookkeeping push throws.
      const k = new Kontororu();
      const listener = jest.fn();

      expect(() => k.addEventListener('__proto__', listener)).not.toThrow();
      expect(k.getListeners('__proto__')).toEqual([listener]);

      k.dispatchEvent(new Event('__proto__'));
      expect(listener).toHaveBeenCalledTimes(1);

      k.removeEventListener('__proto__', listener);
      expect(k.getListeners('__proto__')).toEqual([]);
    });

    test('keeps constructor and toString separate from Object members', () => {
      const k = new Kontororu();
      const onConstructor = jest.fn();
      const onToString = jest.fn();

      k.addEventListener('constructor', onConstructor);
      k.addEventListener('toString', onToString);

      expect(k.getListeners('constructor')).toEqual([onConstructor]);
      expect(k.getListeners('toString')).toEqual([onToString]);
    });
  });

  describe('events', () => {
    test('CustomEvent detail reaches the listener', () => {
      const k = new Kontororu();
      const listener = jest.fn();

      k.addEventListener('data', listener);
      k.dispatchEvent(new CustomEvent('data', { detail: { value: 42 } }));

      expect((listener.mock.calls[0][0] as CustomEvent).detail).toEqual({ value: 42 });
    });

    test('ignores a null listener', () => {
      const k = new Kontororu();

      expect(k.addEventListener('ping', null)).toBe(k);
      expect(k.removeEventListener('ping', null)).toBe(k);
      expect(k.getListeners('ping')).toEqual([]);
    });

    test('tracks and calls an EventListenerObject', () => {
      const k = new Kontororu();
      const handler = { handleEvent: jest.fn() };

      k.addEventListener('ping', handler);
      expect(k.getListeners('ping')).toEqual([handler]);

      k.dispatchEvent(new Event('ping'));
      expect(handler.handleEvent).toHaveBeenCalledTimes(1);

      k.removeEventListener('ping', handler);
      k.dispatchEvent(new Event('ping'));
      expect(handler.handleEvent).toHaveBeenCalledTimes(1);
      expect(k.getListeners('ping')).toEqual([]);
    });
  });

  describe('options: once', () => {
    test('fires once, then is no longer tracked', () => {
      const k = new Kontororu();
      const listener = jest.fn();

      k.addEventListener('ping', listener, { once: true });
      expect(k.getListeners('ping')).toEqual([listener]);

      k.dispatchEvent(new Event('ping'));
      k.dispatchEvent(new Event('ping'));

      expect(listener).toHaveBeenCalledTimes(1);
      expect(k.getListeners('ping')).toEqual([]);
    });

    test('is untracked before the listener runs, as EventTarget does', () => {
      const k = new Kontororu();
      let seen: unknown[] | null = null;
      const listener = () => {
        seen = k.getListeners('ping');
      };

      k.addEventListener('ping', listener, { once: true });
      k.dispatchEvent(new Event('ping'));

      expect(seen).toEqual([]);
    });

    test('calls a function listener with the target as this', () => {
      const k = new Kontororu();
      const listener = jest.fn();

      k.addEventListener('ping', listener, { once: true });
      k.dispatchEvent(new Event('ping'));

      expect(listener.mock.contexts[0]).toBe(k);
    });

    test('calls an EventListenerObject once', () => {
      const k = new Kontororu();
      const handler = { handleEvent: jest.fn() };

      k.addEventListener('ping', handler, { once: true });
      k.dispatchEvent(new Event('ping'));
      k.dispatchEvent(new Event('ping'));

      expect(handler.handleEvent).toHaveBeenCalledTimes(1);
      expect(k.getListeners('ping')).toEqual([]);
    });

    test('removing before dispatch stops it firing', () => {
      const k = new Kontororu();
      const listener = jest.fn();

      k.addEventListener('ping', listener, { once: true });
      k.removeEventListener('ping', listener);
      k.dispatchEvent(new Event('ping'));

      expect(listener).not.toHaveBeenCalled();
      expect(k.getListeners('ping')).toEqual([]);
    });

    test('a repeated registration does not fire twice', () => {
      const k = new Kontororu();
      const listener = jest.fn();

      k.addEventListener('ping', listener, { once: true });
      k.addEventListener('ping', listener, { once: true });
      k.dispatchEvent(new Event('ping'));

      expect(listener).toHaveBeenCalledTimes(1);
    });
  });

  describe('options: signal', () => {
    test('abort stops it firing and untracks it', () => {
      const k = new Kontororu();
      const controller = new AbortController();
      const listener = jest.fn();

      k.addEventListener('ping', listener, { signal: controller.signal });
      expect(k.getListeners('ping')).toEqual([listener]);

      controller.abort();
      k.dispatchEvent(new Event('ping'));

      expect(listener).not.toHaveBeenCalled();
      expect(k.getListeners('ping')).toEqual([]);
    });

    test('an already aborted signal registers nothing', () => {
      const k = new Kontororu();
      const listener = jest.fn();

      k.addEventListener('ping', listener, { signal: AbortSignal.abort() });
      k.dispatchEvent(new Event('ping'));

      expect(listener).not.toHaveBeenCalled();
      expect(k.getListeners('ping')).toEqual([]);
    });

    test('an old signal does not drop a newer registration', () => {
      const k = new Kontororu();
      const controller = new AbortController();
      const listener = jest.fn();

      k.addEventListener('ping', listener, { signal: controller.signal });
      k.removeEventListener('ping', listener);
      k.addEventListener('ping', listener);

      controller.abort();
      k.dispatchEvent(new Event('ping'));

      expect(listener).toHaveBeenCalledTimes(1);
      expect(k.getListeners('ping')).toEqual([listener]);
    });

    test('works alongside once', () => {
      const k = new Kontororu();
      const controller = new AbortController();
      const listener = jest.fn();

      k.addEventListener('ping', listener, { once: true, signal: controller.signal });
      controller.abort();
      k.dispatchEvent(new Event('ping'));

      expect(listener).not.toHaveBeenCalled();
      expect(k.getListeners('ping')).toEqual([]);
    });
  });

  describe('options: capture', () => {
    test('tracks capture and bubble registrations separately', () => {
      const k = new Kontororu();
      const listener = jest.fn();

      k.addEventListener('ping', listener, true);
      k.addEventListener('ping', listener, { capture: false });

      expect(k.getListeners('ping')).toEqual([listener]);

      k.dispatchEvent(new Event('ping'));
      expect(listener).toHaveBeenCalledTimes(2);

      k.removeEventListener('ping', listener, { capture: true });
      k.dispatchEvent(new Event('ping'));

      expect(listener).toHaveBeenCalledTimes(3);
      expect(k.getListeners('ping')).toEqual([listener]);

      k.removeEventListener('ping', listener);
      expect(k.getListeners('ping')).toEqual([]);
    });

    test('removing without capture leaves a capture registration', () => {
      const k = new Kontororu();
      const listener = jest.fn();

      k.addEventListener('ping', listener, true);
      k.removeEventListener('ping', listener);
      k.dispatchEvent(new Event('ping'));

      expect(listener).toHaveBeenCalledTimes(1);
      expect(k.getListeners('ping')).toEqual([listener]);
    });

    test('removeAllEventListeners() clears both phases', () => {
      const k = new Kontororu();
      const a = jest.fn();
      const b = jest.fn();

      k.addEventListener('ping', a, true);
      k.addEventListener('ping', b);
      k.removeAllEventListeners();
      k.dispatchEvent(new Event('ping'));

      expect(a).not.toHaveBeenCalled();
      expect(b).not.toHaveBeenCalled();
      expect(k.getListeners('ping')).toEqual([]);
    });
  });

  describe('typing', () => {
    // These assertions are checked by `npm run typecheck`; the runtime calls
    // only confirm the typed paths still register.
    type Events = {
      count: CustomEvent<number>;
      reset: Event;
    };

    interface InterfaceEvents {
      count: CustomEvent<number>;
    }

    test('an untyped Kontororu accepts any type and listener', () => {
      const k = new Kontororu();

      k.addEventListener('anything', () => {});
      k.addEventListener('anything', jest.fn());
      k.addEventListener('anything', { handleEvent: () => {} });
      k.addEventListener('anything', (event: Event) => event.type);

      expect(k.getListeners('anything')).toHaveLength(4);
    });

    test('a typed Kontororu hands each listener its event', () => {
      const k = new Kontororu<Events>();
      const counts: number[] = [];

      k.addEventListener('count', (event) => {
        counts.push(event.detail);
      }).addEventListener('reset', (event: Event) => event.type);

      // @ts-expect-error detail is a number, not a string
      k.addEventListener('count', (event: CustomEvent<string>) => event.detail);

      // @ts-expect-error not an event of this map
      k.addEventListener('cuont', (event: CustomEvent<number>) => event.detail);

      k.dispatchEvent(new CustomEvent('count', { detail: 3 }));

      const listeners: KontororuListener<CustomEvent<number>>[] = k.getListeners('count');

      expect(counts).toEqual([3]);
      expect(listeners).toHaveLength(2);
    });

    test('accepts an interface as the event map', () => {
      const k = new Kontororu<InterfaceEvents>();
      const listener = (event: CustomEvent<number>) => event.detail;

      k.addEventListener('count', listener);
      k.removeEventListener('count', listener);

      expect(k.getListeners('count')).toEqual([]);
    });

    test('is still an EventTarget', () => {
      const target: EventTarget = new Kontororu<Events>();

      expect(target).toBeInstanceOf(EventTarget);
    });
  });
});
