/*******************************************************************************
    Copyright (C) 2026 Duck Duck Go, Inc.

    This program is free software: you can redistribute it and/or modify
    it under the terms of the GNU General Public License as published by
    the Free Software Foundation, either version 3 of the License, or
    (at your option) any later version.

    This program is distributed in the hope that it will be useful,
    but WITHOUT ANY WARRANTY; without even the implied warranty of
    MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
    GNU General Public License for more details.

    You should have received a copy of the GNU General Public License
    along with this program.  If not, see {http://www.gnu.org/licenses/}.
*/

/**
 * Defines a stub `window.admiral` before Admiral's bootstrap runs. The payload sees Admiral as already
 * loaded, with no ad blocker detected, and exits before it shows its adblock wall or loads anything else.
 * content-scripts.json limits it to the sites that load Admiral, in the top frame.
 */
(function admiralStub() {
    const noop = () => {};
    const state = { _loaded: new Proxy({}, { get: () => true }) };
    const fired = {
        'measure.detected': [{ adblocking: false, subscribed: false, whitelisted: false }],
        'targeting.ready': [{}],
    };
    const api = {
        cas(key, callback) {
            callback(state[key], key in state);
        },
        get(key, callback) {
            if (typeof callback === 'function') {
                callback(state[key], key in state);
            }
        },
        getOrSet(key, value, callback) {
            if (typeof callback === 'function') {
                callback(key in state ? state[key] : value, key in state);
            }
        },
        after(event, callback) {
            if (fired[event] && typeof callback === 'function') {
                callback(...fired[event]);
            }
        },
        once(event, callback) {
            api.after(event, callback);
        },
        ready(callback) {
            if (typeof callback === 'function') {
                callback();
            }
        },
        triggerEvent() {
            return Promise.resolve([]);
        },
        flushUsed() {
            return [];
        },
    };
    const commands = new Proxy(api, { get: (target, name) => (name in target ? target[name] : noop) });
    const stub = function (command, ...args) {
        try {
            return commands[command](...args);
        } catch {
            return undefined;
        }
    };
    stub.loaded = true;
    stub.a = commands;
    Object.defineProperty(window, 'admiral', { get: () => stub, set: noop, configurable: false });
})();
