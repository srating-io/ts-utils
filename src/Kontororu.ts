/*
 * Copyright 2026 Evan Smalley.
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *     http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 */

// コントロール

/**
 * Event type to the Event subclass dispatched for it, in the shape of lib.dom's
 * HTMLElementEventMap. Listeners receive the Event itself, so a payload goes on
 * a CustomEvent's detail: `{ message: CustomEvent<Message> }`.
 */
export type KontororuEventMap = Record<string, Event>;

export type KontororuListener<E extends Event = Event> = ((event: E) => void) | { handleEvent(event: E): void };

type Listener = EventListenerOrEventListenerObject;

interface Registration {
  /** What was handed to EventTarget: the listener itself, or its once wrapper. */
  native: Listener;
  signal?: AbortSignal;
  onAbort?: () => void;
}

type Registry = Map<string, Map<Listener, Registration>>;

function isCapture(options?: boolean | EventListenerOptions): boolean {
  return typeof options === 'boolean' ? options : !!options?.capture;
}

// Node's removeEventListener reads only options.capture, so a boolean `true`
// would remove the bubble registration instead. Shared to avoid allocating.
const CAPTURE: EventListenerOptions = Object.freeze({ capture: true });
const BUBBLE: EventListenerOptions = Object.freeze({ capture: false });

/**
 * Drop a registration from the bookkeeping, but only the one it was called
 * for: an abort or once firing that arrives after the listener was removed and
 * registered again must not take the newer registration with it.
 */
function forget(registered: Map<Listener, Registration>, listener: Listener, registration: Registration) {
  if (registered.get(listener) !== registration) {
    return;
  }

  registered.delete(listener);

  const { signal, onAbort } = registration;

  if (signal && onAbort) {
    signal.removeEventListener('abort', onAbort);
  }
}

export class Kontororu<TEvents extends { [K in keyof TEvents]: Event } = KontororuEventMap> extends EventTarget {
  /**
   * Map membership is what keeps registration, removal and teardown O(1) per
   * listener instead of a scan of everything registered for that type.
   *
   * A Map rather than an object literal because an event type is a
   * caller-supplied string: '__proto__' on an object literal resolves to the
   * prototype rather than to an entry of its own.
   *
   * EventTarget keys a registration by (type, listener, capture), so capture
   * registrations are tracked apart from the rest to match it.
   */
  private listeners: Registry = new Map();

  private captureListeners: Registry = new Map();

  addEventListener<K extends keyof TEvents & string>(
    type: K,
    listener: KontororuListener<TEvents[K]> | null,
    options?: boolean | AddEventListenerOptions,
  ): this;

  // The base signature, which an override must still accept.
  addEventListener(
    type: string,
    listener: EventListenerOrEventListenerObject | null,
    options?: boolean | AddEventListenerOptions,
  ): this;

  addEventListener(type: string, listener: Listener | null, options?: boolean | AddEventListenerOptions): this {
    if (!listener) {
      return this;
    }

    const capture = isCapture(options);
    const registry = capture ? this.captureListeners : this.listeners;
    let registered = registry.get(type);

    if (!registered) {
      registered = new Map();
      registry.set(type, registered);
    }

    // EventTarget ignores a repeated (type, listener, capture), so the
    // bookkeeping must not record it twice either. Returning before super also
    // keeps a second once wrapper from being registered beside the first.
    if (registered.has(listener)) {
      return this;
    }

    const signal = typeof options === 'object' ? options.signal : undefined;

    if (signal?.aborted) {
      return this;
    }

    const registration: Registration = { native: listener };
    const tracked = registered;

    // EventTarget drops a once listener as it fires without telling anyone, so
    // the wrapper is how the bookkeeping hears about it.
    if (typeof options === 'object' && options.once) {
      registration.native = (event: Event) => {
        forget(tracked, listener, registration);

        if (typeof listener === 'function') {
          listener.call(this, event);
        } else {
          listener.handleEvent(event);
        }
      };
    }

    let forwarded = options;

    // The abort is handled here rather than by EventTarget: Node's removes
    // whatever (type, listener, capture) is registered when the signal fires,
    // including a later registration that never had the signal.
    if (signal) {
      const onAbort = () => {
        if (tracked.get(listener) === registration) {
          this.removeEventListener(type, listener, capture ? CAPTURE : BUBBLE);
        }
      };

      registration.signal = signal;
      registration.onAbort = onAbort;
      signal.addEventListener('abort', onAbort, { once: true });

      forwarded = { ...(options as AddEventListenerOptions), signal: undefined };
    }

    registered.set(listener, registration);
    super.addEventListener(type, registration.native, forwarded);

    return this;
  }

  removeEventListener<K extends keyof TEvents & string>(
    type: K,
    listener: KontororuListener<TEvents[K]> | null,
    options?: boolean | EventListenerOptions,
  ): this;

  removeEventListener(
    type: string,
    listener: EventListenerOrEventListenerObject | null,
    options?: boolean | EventListenerOptions,
  ): this;

  removeEventListener(type: string, listener: Listener | null, options?: boolean | EventListenerOptions): this {
    if (!listener) {
      return this;
    }

    const capture = isCapture(options);
    const registered = (capture ? this.captureListeners : this.listeners).get(type);
    const registration = registered?.get(listener);

    super.removeEventListener(type, registration ? registration.native : listener, capture ? CAPTURE : BUBBLE);

    if (registered && registration) {
      forget(registered, listener, registration);
    }

    return this;
  }

  removeAllEventListeners() {
    this.removeRegistry(this.listeners, false);
    this.removeRegistry(this.captureListeners, true);
  }

  getListeners<K extends keyof TEvents & string>(type: K): KontororuListener<TEvents[K]>[] {
    const bubbling = this.listeners.get(type);
    const capturing = this.captureListeners.get(type);

    // A copy: the internal Map is the bookkeeping, and handing it out would let
    // a caller desynchronise it from the EventTarget underneath.
    if (!capturing?.size) {
      return bubbling ? [...bubbling.keys()] : [];
    }

    if (!bubbling?.size) {
      return [...capturing.keys()];
    }

    // A listener registered for both phases is still one listener.
    return [...new Set([...bubbling.keys(), ...capturing.keys()])];
  }

  private removeRegistry(registry: Registry, capture: boolean) {
    // Removing entries from a Map mid-iteration is well defined -- an entry
    // deleted before it is reached is simply never visited -- so this walks
    // the live Map rather than a copy of it.
    registry.forEach((registered, type) => {
      registered.forEach((registration, listener) => {
        this.removeEventListener(type, listener, capture);
      });
    });
  }
}
