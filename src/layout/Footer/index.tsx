'use client';

import { Layout } from 'antd';
import type React from 'react';

const { Footer } = Layout;

function FooterWrapper(): React.ReactElement {
  const currentYear = new Date().getFullYear();

  return (
    <Footer style={{ textAlign: 'center' }}>Ant Design ©{currentYear} Created by Ant UED</Footer>
  );
}

export default FooterWrapper;
