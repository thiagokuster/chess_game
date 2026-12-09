import React from 'react';
import './desk.css';

export const DeskScene: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="rc-desk">
    <div className="rc-desk-noise" aria-hidden="true" />
    <div className="rc-desk-lamp" aria-hidden="true" />
    <div className="rc-desk-content">{children}</div>
  </div>
);
