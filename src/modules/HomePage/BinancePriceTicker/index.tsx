import { ArrowDownOutlined, ArrowUpOutlined } from '@ant-design/icons';
import { Alert, Badge, Card, Col, Empty, Row, Space, Spin, Statistic } from 'antd';
import type React from 'react';
import { useWebSocket } from '@/hooks/useWebSocket';

/**
 * Binance ticker data interface
 */
interface BinanceTickerData {
  s: string; // Symbol (BTCUSDT)
  c: string; // Last price
  p: string; // Price change
  P: string; // Price change percent
  h: string; // High price 24h
  l: string; // Low price 24h
}

/**
 * BinancePriceTicker Component
 *
 * Displays real-time Bitcoin price from Binance WebSocket with auto-reconnection
 * Uses Ant Design components for consistent UI
 */
export const BinancePriceTicker: React.FC = () => {
  const {
    status,
    data: ticker,
    error,
    reconnect
  } = useWebSocket<BinanceTickerData>('wss://stream.binance.com:9443/ws/btcusdt@ticker', {
    autoReconnect: true,
    maxReconnectAttempts: 10,
    initialReconnectDelay: 1000,
    maxReconnectDelay: 30000,
    throttleDelay: 0,
    debug: process.env.NODE_ENV === 'development'
  });

  // Loading state
  if (status === 'CONNECTING') {
    return (
      <Card style={{ maxWidth: 400, margin: '0 auto' }}>
        <Spin tip="Đang kết nối đến Binance WebSocket..." />
      </Card>
    );
  }

  // Error state
  if (status === 'ERROR' || error) {
    return (
      <Card style={{ maxWidth: 400, margin: '0 auto' }}>
        <Alert
          message="Lỗi kết nối"
          description={error?.message || 'Không thể kết nối đến máy chủ Binance'}
          type="error"
          showIcon
          action={
            <button
              type="button"
              onClick={reconnect}
              style={{ color: '#0050b3', cursor: 'pointer' }}
            >
              Thử lại
            </button>
          }
        />
      </Card>
    );
  }

  // Disconnected state
  if (status === 'DISCONNECTED' || !ticker) {
    return (
      <Card style={{ maxWidth: 400, margin: '0 auto' }}>
        <Empty description="Mất kết nối với máy chủ Binance" style={{ marginTop: '24px' }} />
      </Card>
    );
  }

  // Calculate values
  const isPositive = parseFloat(ticker.P) >= 0;
  const currentPrice = parseFloat(ticker.c);
  const changePercent = parseFloat(ticker.P);
  const highPrice = parseFloat(ticker.h);
  const lowPrice = parseFloat(ticker.l);

  return (
    <Card
      style={{
        maxWidth: 400,
        margin: '0 auto'
      }}
      title={
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span>{ticker.s}</span>
          <Badge status="success" text="Live" />
        </div>
      }
    >
      <Space direction="vertical" size="large" style={{ width: '100%' }}>
        {/* Current Price */}
        <Statistic
          title="Current Price"
          value={currentPrice}
          prefix="$"
          precision={2}
          valueStyle={{ fontSize: '32px' }}
        />

        {/* 24h Price Change */}
        <Statistic
          title="24h Change"
          value={Math.abs(changePercent)}
          precision={2}
          suffix="%"
          prefix={isPositive ? <ArrowUpOutlined /> : <ArrowDownOutlined />}
          valueStyle={{
            color: isPositive ? '#52c41a' : '#ff4d4f'
          }}
        />

        {/* High/Low Stats */}
        <Row gutter={16}>
          <Col span={12}>
            <Statistic title="High 24h" value={highPrice} prefix="$" precision={2} />
          </Col>
          <Col span={12}>
            <Statistic title="Low 24h" value={lowPrice} prefix="$" precision={2} />
          </Col>
        </Row>
      </Space>
    </Card>
  );
};
