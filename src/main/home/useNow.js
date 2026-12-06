import { useEffect, useState } from 'react';

// Relógio que avança a cada `intervalMs`: faz uma posição velha virar "sem sinal" e mantém o
// "há 12 min" correto sem precisar de evento novo do servidor.
const useNow = (intervalMs = 30000) => {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(timer);
  }, [intervalMs]);

  return now;
};

export default useNow;
