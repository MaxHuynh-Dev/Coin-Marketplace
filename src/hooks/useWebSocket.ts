import { useCallback, useEffect, useRef, useState } from 'react';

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
   * Log debug messages
   */
  const log = useCallback(
    (message: string, data?: unknown) => {
      if (debug) {
        console.log(`[WebSocket] ${message}`, data ?? '');
      }
    },
    [debug]
  );

  /**
   * Calculate exponential backoff delay
   */
  const getReconnectDelay = useCallback((): number => {
    const delay = initialReconnectDelay * 2 ** reconnectCountRef.current;
    return Math.min(delay, maxReconnectDelay);
  }, [initialReconnectDelay, maxReconnectDelay]);

  /**
   * Update state with throttling support
   */
  const updateState = useCallback(
    (newData: T) => {
      latestDataRef.current = newData;

      if (throttleDelay === 0) {
        // No throttling - immediate update
        if (isMountedRef.current) {
          setData(newData);
        }
      } else {
        // Throttle using requestAnimationFrame
        if (!animationFrameIdRef.current) {
          animationFrameIdRef.current = requestAnimationFrame(() => {
            if (isMountedRef.current && latestDataRef.current) {
              setData(latestDataRef.current);
            }
            animationFrameIdRef.current = null;
          });
        }
      }
    },
    [throttleDelay]
  );

  /**
   * Parse incoming message
   */
  const handleMessage = useCallback(
    (event: MessageEvent) => {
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
    },
    [parser, updateState, log]
  );

  /**
   * Connect to WebSocket
   */
  const connect = useCallback(() => {
    if (!isMountedRef.current) return;

    log(`Connecting to ${url}`);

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
              setStatus('CONNECTING');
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
  }, [
    url,
    handleMessage,
    autoReconnect,
    maxReconnectAttempts,
    getReconnectDelay,
    onOpen,
    onClose,
    onError,
    log
  ]);

  /**
   * Manually reconnect
   */
  const reconnect = useCallback(() => {
    log('Manual reconnect requested');
    reconnectCountRef.current = 0;
    if (reconnectTimeoutRef.current) {
      clearTimeout(reconnectTimeoutRef.current);
    }
    if (wsRef.current) {
      wsRef.current.close();
    }
    if (isMountedRef.current) {
      setStatus('CONNECTING');
      connect();
    }
  }, [connect, log]);

  /**
   * Send message through WebSocket
   */
  const send = useCallback(
    (message: string | BufferSource | Blob) => {
      if (wsRef.current?.readyState === WebSocket.OPEN) {
        wsRef.current.send(message);
        log('Message sent:', message);
      } else {
        log('WebSocket not ready to send', { status: wsRef.current?.readyState });
      }
    },
    [log]
  );

  /**
   * Close WebSocket connection
   */
  const close = useCallback(() => {
    log('Closing connection');
    if (reconnectTimeoutRef.current) {
      clearTimeout(reconnectTimeoutRef.current);
    }
    if (wsRef.current) {
      wsRef.current.close();
    }
  }, [log]);

  /**
   * Lifecycle: Connect on mount, cleanup on unmount
   */
  useEffect(() => {
    isMountedRef.current = true;
    setStatus('CONNECTING');
    connect();

    return () => {
      isMountedRef.current = false;

      // Cleanup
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
  }, [connect]);

  return {
    status,
    data,
    error,
    send,
    close,
    reconnect
  };
}
