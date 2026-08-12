'use client';

import { useGSAP } from '@gsap/react';
import { Button } from 'antd';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import type React from 'react';
import { useRef } from 'react';

// Register GSAP ScrollTrigger
gsap.registerPlugin(ScrollTrigger);

function HomePage(): React.ReactElement {
  return (
    <div>
      <Button type="primary">Button</Button>
    </div>
  );
}

export default HomePage;
