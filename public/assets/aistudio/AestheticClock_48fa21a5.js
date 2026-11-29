import React, { useState, useEffect } from 'react';

const AestheticClock = () => {
  const [time, setTime] = useState(new Date());

  useEffect(() => {
    const timer = setInterval(() => setTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  return (
    <div className="clock-tile">
      <h1 className="big-time">{time.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</h1>
      <p className="date-string">{time.toLocaleDateString(undefined, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</p>
    </div>
  );
};

export default AestheticClock;
