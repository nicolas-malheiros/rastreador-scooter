import { useCallback, useEffect, useState } from 'react';
import { useRestriction } from '../../common/util/permissions';

const ENGINE_STOP = 'engineStop';
const ENGINE_RESUME = 'engineResume';

const normalize = (value) =>
  (value || '')
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .trim()
    .toLowerCase();

// Comando salvo do tipo "custom" identificado pela descrição (ver docs/COMANDOS.md).
const matchesDescription = (command, type) => {
  if (command.type !== 'custom') return false;
  const description = normalize(command.description);
  if (type === ENGINE_RESUME) return /^(desbloquear|unlock)/.test(description);
  return /^(bloquear|lock)/.test(description);
};

const findCommand = (saved, types, type) => {
  // Um comando salvo (cadastrado em Configurações > Comandos) tem prioridade: ele funciona
  // mesmo para usuários com "limitar comandos" e pode carregar parâmetros específicos.
  const savedCommand =
    saved.find((it) => it.type === type) || saved.find((it) => matchesDescription(it, type));
  if (savedCommand) return savedCommand;
  if (types.some((it) => it.type === type)) return { type, attributes: {} };
  return null;
};

// Descobre se o rastreador aceita bloqueio/desbloqueio e envia os comandos.
const useEngineCommands = (deviceId) => {
  const readonly = useRestriction('readonly');
  const limitCommands = useRestriction('limitCommands');

  const [state, setState] = useState({ loading: true, stop: null, resume: null, failed: false });

  useEffect(() => {
    if (!deviceId || readonly) {
      setState({ loading: false, stop: null, resume: null, failed: false });
      return undefined;
    }
    const controller = new AbortController();
    const { signal } = controller;
    setState({ loading: true, stop: null, resume: null, failed: false });

    const load = async () => {
      const query = new URLSearchParams({ deviceId }).toString();
      const [savedResult, typesResult] = await Promise.allSettled([
        fetch(`/api/commands/send?${query}`, { signal }).then((r) => (r.ok ? r.json() : [])),
        limitCommands
          ? Promise.resolve([])
          : fetch(`/api/commands/types?${query}`, { signal }).then((r) => {
              if (!r.ok) throw new Error(r.statusText);
              return r.json();
            }),
      ]);
      if (signal.aborted) return;
      const saved = savedResult.status === 'fulfilled' ? savedResult.value : [];
      const types = typesResult.status === 'fulfilled' ? typesResult.value : [];
      setState({
        loading: false,
        stop: findCommand(saved, types, ENGINE_STOP),
        resume: findCommand(saved, types, ENGINE_RESUME),
        failed: savedResult.status === 'rejected' && typesResult.status === 'rejected',
      });
    };
    load().catch(() => {
      if (!signal.aborted) {
        setState({ loading: false, stop: null, resume: null, failed: true });
      }
    });
    return () => controller.abort();
  }, [deviceId, readonly, limitCommands]);

  // Retorna 'sent' (entregue ao rastreador) ou 'queued' (rastreador offline, fica na fila).
  const send = useCallback(
    async (kind) => {
      const command = kind === 'stop' ? state.stop : state.resume;
      if (!command) throw new Error('unsupported');
      const response = await fetch('/api/commands/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...command, deviceId }),
      });
      if (!response.ok) {
        throw new Error((await response.text()) || response.statusText);
      }
      return response.status === 202 ? 'queued' : 'sent';
    },
    [deviceId, state.stop, state.resume],
  );

  return {
    ...state,
    supported: Boolean(state.stop || state.resume),
    hidden: readonly,
    send,
  };
};

export default useEngineCommands;
