import { useEffect, useRef, useState } from 'react';

/**
 * Connection status states for WebSocket
 */
type WebSocketStatus = 'CONNECTING' | 'CONNECTED' | 'DISCONNECTED' | 'ERROR';

/**
 * Configuration options for useWebSocket hook
 */
interface UseWebSocketOptions {
  /** Whether to automatically reconnect on disconnect (default: true) */
  autoReconnect?: boolean;
  /** Maximum number of reconnection attempts (default: 10) */
  maxReconnectAttempts?: number;
  /** Initial reconnection delay in ms (default: 1000) */
  initialReconnectDelay?: number;
  /** Maximum reconnection delay in ms (default: 30000) */
  maxReconnectDelay?: number;
  /** Parser function for incoming messages (default: JSON.parse) */
  parser?: (data: string) => unknown;
  /** Throttle delay in ms for state updates (default: 0 - no throttle) */
  throttleDelay?: number;
  /** Enable console logging for debugging (default: false) */
  debug?: boolean;
  /** Called when connection is established */
  onOpen?: () => void;
  /** Called when connection is closed */
  onClose?: () => void;
  /** Called when error occurs */
  onError?: (error: Event) => void;
}

/**
 * Return type for useWebSocket hook
 */
interface UseWebSocketReturn<T> {
  /** Current connection status */
  status: WebSocketStatus;
  /** Latest received data */
  data: T | null;
  /** Current error if any */
  error: Error | null;
  /** Function to manually send message through WebSocket */
  send: (message: string | BufferSource | Blob) => void;
  /** Function to manually close connection */
  close: () => void;
  /** Function to manually reconnect */
  reconnect: () => void;
}

/**
 * Custom hook for managing WebSocket connections
 *
 * Features:
 * - Automatic reconnection with exponential backoff
 * - Generic type support for type-safe data handling
 * - Performance throttling to reduce re-renders
 * - Comprehensive error handling
 * - Full lifecycle management with cleanup
 * - Debug logging support
 * - React Compiler optimized (no manual memoization)
 *
 * @template T - Type of data received from WebSocket
 * @param url - WebSocket URL to connect to
 * @param options - Configuration options
 * @returns Object containing status, data, error, and control functions
 *
 * @example
 * ```tsx
 * interface TickerData {
 *   s: string;
 *   c: string;
 *   P: string;
 * }
 *
 * const { status, data, error } = useWebSocket<TickerData>(
 *   'wss://stream.binance.com:9443/ws/btcusdt@ticker',
 *   {
 *     autoReconnect: true,
 *     throttleDelay: 100,
 *     debug: true
 *   }
 * );
 * ```
 */
export function useWebSocket<T = unknown>(
  url: string,
  options: UseWebSocketOptions = {}
): UseWebSocketReturn<T> {
  const {
    autoReconnect = true,
    maxReconnectAttempts = 10,
    initialReconnectDelay = 1000,
    maxReconnectDelay = 30000,
    parser = JSON.parse,
    throttleDelay = 0,
    debug = false,
    onOpen,
    onClose,
    onError
  } = options;

  // State management
  const [status, setStatus] = useState<WebSocketStatus>('CONNECTING');
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<Error | null>(null);

  // Refs for managing WebSocket lifecycle
  const wsRef = useRef<WebSocket | null>(null);
  const latestDataRef = useRef<T | null>(null);
  const reconnectCountRef = useRef(0);
  const reconnectTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const animationFrameIdRef = useRef<number | null>(null);
  const isMountedRef = useRef(true);

  /**
   * Send message through WebSocket
   */
  const send = (message: string | BufferSource | Blob) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      if (debug) console.log('[WebSocket] Message sent:', message);
      wsRef.current.send(message);
    } else {
      if (debug)
        console.log('[WebSocket] WebSocket not ready to send', {
          status: wsRef.current?.readyState
        });
    }
  };

  /**
   * Close WebSocket connection
   */
  const close = () => {
    if (debug) console.log('[WebSocket] Closing connection');
    if (reconnectTimeoutRef.current) {
      clearTimeout(reconnectTimeoutRef.current);
    }
    if (wsRef.current) {
      wsRef.current.close();
    }
  };

  /**
   * Manually reconnect - closes and lets onclose handler trigger reconnection
   */
  const reconnect = () => {
    if (debug) console.log('[WebSocket] Manual reconnect requested');
    reconnectCountRef.current = 0;
    if (reconnectTimeoutRef.current) {
      clearTimeout(reconnectTimeoutRef.current);
    }
    if (wsRef.current) {
      wsRef.current.close();
    }
  };

  /**
   * Lifecycle: Connect on mount, cleanup on unmount
   */
  useEffect(() => {
    isMountedRef.current = true;

    const log = (message: string, logData?: unknown) => {
      if (debug) {
        console.log(`[WebSocket] ${message}`, logData ?? '');
      }
    };

    const getReconnectDelay = () => {
      const delay = initialReconnectDelay * 2 ** reconnectCountRef.current;
      return Math.min(delay, maxReconnectDelay);
    };

    const updateState = (newData: T) => {
      latestDataRef.current = newData;

      if (throttleDelay === 0) {
        if (isMountedRef.current) {
          setData(newData);
        }
      } else {
        if (!animationFrameIdRef.current) {
          animationFrameIdRef.current = requestAnimationFrame(() => {
            if (isMountedRef.current && latestDataRef.current) {
              setData(latestDataRef.current);
            }
            animationFrameIdRef.current = null;
          });
        }
      }
    };

    const handleMessage = (event: MessageEvent) => {
      try {
        const parsedData = parser(event.data) as T;
        updateState(parsedData);
      } catch (err) {
        const parseError = new Error(
          `Failed to parse WebSocket message: ${err instanceof Error ? err.message : String(err)}`
        );
        log('Parse error:', parseError);
        if (isMountedRef.current) {
          setError(parseError);
        }
      }
    };

    const connect = () => {
      if (!isMountedRef.current) return;

      log(`Connecting to ${url}`);
      setStatus('CONNECTING');

      try {
        const ws = new WebSocket(url);

        ws.onopen = () => {
          if (!isMountedRef.current) return;
          log('Connected');
          reconnectCountRef.current = 0;
          setStatus('CONNECTED');
          setError(null);
          onOpen?.();
        };

        ws.onmessage = handleMessage;

        ws.onerror = (event) => {
          if (!isMountedRef.current) return;
          const wsError = new Error('WebSocket error');
          log('Error:', event);
          setStatus('ERROR');
          setError(wsError);
          onError?.(event);
        };

        ws.onclose = () => {
          if (!isMountedRef.current) return;
          log('Disconnected');
          setStatus('DISCONNECTED');
          onClose?.();

          // Attempt reconnection if enabled and not max attempts reached
          if (autoReconnect && reconnectCountRef.current < maxReconnectAttempts) {
            const delay = getReconnectDelay();
            log(
              `Reconnecting in ${delay}ms (attempt ${reconnectCountRef.current + 1}/${maxReconnectAttempts})`
            );
            reconnectCountRef.current += 1;

            reconnectTimeoutRef.current = setTimeout(() => {
              if (isMountedRef.current) {
                connect();
              }
            }, delay);
          }
        };

        wsRef.current = ws;
      } catch (err) {
        const connectError = new Error(
          `Failed to create WebSocket: ${err instanceof Error ? err.message : String(err)}`
        );
        log('Connection error:', connectError);
        if (isMountedRef.current) {
          setError(connectError);
          setStatus('ERROR');
        }
      }
    };

    connect();

    return () => {
      isMountedRef.current = false;

      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current);
      }
      if (animationFrameIdRef.current) {
        cancelAnimationFrame(animationFrameIdRef.current);
      }
      if (wsRef.current) {
        wsRef.current.close();
      }
    };
  }, [
    url,
    autoReconnect,
    maxReconnectAttempts,
    initialReconnectDelay,
    maxReconnectDelay,
    parser,
    throttleDelay,
    debug,
    onOpen,
    onClose,
    onError
  ]);

  return {
    status,
    data,
    error,
    send,
    close,
    reconnect
  };
}
