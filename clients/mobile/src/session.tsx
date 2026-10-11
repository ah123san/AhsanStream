import React, { createContext, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Linking } from 'react-native';
import * as Crypto from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';
import { StreamClient, type Connection } from '../../shared/api';
import { ConnectionFlow, isAppCallback } from '../../shared/connect';
import { backend, type Account, type Preferences } from '../../shared/contracts';
import { preferenceForm, type Section } from '../../shared/settings';
const storageKey = 'ahsan.viewer.connection.v1', pendingKey = 'ahsan.viewer.pending.v1';
const storageOptions = { keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY };
type Session = { client: StreamClient; account: Account | null; loading: boolean; error: string; begin: () => Promise<void>; activate: (code: string) => Promise<void>; disconnect: () => Promise<void>; refresh: () => Promise<void>; save: (section: Section, value: Preferences) => Promise<void> };
const Context = createContext<Session | null>(null);
export function SessionProvider({ children }: { children: React.ReactNode }) {
    const client = useMemo(() => new StreamClient(backend), []), generation = useRef(0);
    const [account, setAccount] = useState<Account | null>(null), [loading, setLoading] = useState(true), [error, setError] = useState('');
    const flow = useMemo(() => new ConnectionFlow({
        platform: 'mobile',
        store: {
            readPending: () => SecureStore.getItemAsync(pendingKey, storageOptions),
            writePending: value => value === null ? SecureStore.deleteItemAsync(pendingKey, storageOptions) : SecureStore.setItemAsync(pendingKey, value, storageOptions),
            writeConnection: value => value === null ? SecureStore.deleteItemAsync(storageKey, storageOptions) : SecureStore.setItemAsync(storageKey, JSON.stringify(value), storageOptions),
        },
        randomHex: bytes => Array.from(Crypto.getRandomBytes(bytes), v => v.toString(16).padStart(2, '0')).join(''),
        challenge: value => Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, value),
        connectionUrl: (challenge, destination) => client.connectionUrl(challenge, destination),
        openBrowser: async url => { await Linking.openURL(url); },
        redeem: (code, verifier) => client.activate(code, verifier),
        revoke: async connection => { const discarded = new StreamClient(backend); discarded.setConnection(connection); await discarded.disconnect(); },
        install: connection => { generation.current++; client.setConnection(connection); setAccount(null); },
    }), [client]);
    async function refresh() { const current = generation.current, value = await client.get<Account>('account'); if (current === generation.current) setAccount(value); }
    useEffect(() => {
        let alive = true;
        const current = generation.current;
        const initialized = (async () => {
            try {
                const raw = await SecureStore.getItemAsync(storageKey, storageOptions);
                if (!alive || current !== generation.current) return;
                if (raw) {
                    const connection = JSON.parse(raw) as Connection;
                    if (connection.expiresAt <= Date.now() / 1000) await SecureStore.deleteItemAsync(storageKey, storageOptions);
                    else { client.setConnection(connection); await refresh(); }
                }
            } catch (e) { if (alive && current === generation.current) setError(e instanceof Error ? e.message : 'Could not restore account.'); }
            finally { if (alive) setLoading(false); }
            if (alive) await flow.restorePending();
        })();
        function incoming(url: string | null) {
            if (!isAppCallback(url, 'mobile')) return;
            void initialized.then(async () => {
                if (!alive) return;
                let accepted = false, requestGeneration = generation.current;
                try {
                    accepted = await flow.acceptCallback(url);
                    if (!alive || !accepted) return;
                    requestGeneration = generation.current; setLoading(true);
                    await refresh(); if (alive && requestGeneration === generation.current) setError('');
                } catch (e) { if (alive && requestGeneration === generation.current) setError(e instanceof Error ? e.message : 'Could not connect this app.'); }
                finally { if (alive && accepted && requestGeneration === generation.current) setLoading(false); }
            }).catch(() => { if (alive) setError('Could not restore the app connection. Start again.'); });
        }
        const listener = Linking.addEventListener('url', event => incoming(event.url));
        void initialized.then(() => Linking.getInitialURL()).then(incoming).catch(() => { if (alive) setError('Could not restore the app connection. Start again.'); });
        return () => { alive = false; listener.remove(); generation.current++; flow.invalidate(); client.setConnection(null); };
    }, [client, flow]);
    async function begin() { setError(''); await flow.begin(); }
    async function activate(code: string) {
        if (await flow.acceptCode(code)) { const current = generation.current; await refresh(); if (current === generation.current) setError(''); }
    }
    async function disconnect() {
        const current = ++generation.current;
        const revoke = client.disconnect().then(() => null, () => new Error('Disconnected locally. If offline, revoke this device from the website.'));
        client.setConnection(null); setAccount(null); setLoading(false);
        await flow.clear();
        const failure = await revoke; if (failure && generation.current === current) setError(failure.message);
    }
    async function save(section: Section, value: Preferences) {
        const current = generation.current;
        const response = await client.form<{ preferences: Partial<Preferences> }>('preferences', preferenceForm(section, value));
        if (current === generation.current) setAccount(old => old ? { ...old, preferences: { ...old.preferences, ...response.preferences } } : old);
    }
    return <Context.Provider value={{ client, account, loading, error, begin, activate, disconnect, refresh, save }}>{children}</Context.Provider>;
}
export function useSession() { const value = useContext(Context); if (!value) throw new Error('Missing account provider.'); return value; }
