import React from 'react';
import Lottie from 'lottie-react';

// මේ link එකේ තියෙන්නේ ලස්සන මකරෙක්ගේ animation එකක්
const dragonAnimationUrl = "https://assets9.lottiefiles.com/packages/lf20_5njp9vbg.json";

const FlyingDragon = () => {
  return (
    <div className="fixed inset-0 pointer-events-none z-[5]" style={{ opacity: 0.4 }}>
      <div className="absolute w-[300px] h-[300px] animate-dragon-move">
        <Lottie 
          animationData={null} // අපි පහතින් JSON එක fetch කරගන්නවා හෝ ලින්ක් එක දෙනවා
          path={dragonAnimationUrl}
          loop={true}
        />
      </div>
    </div>
  );
};

export default FlyingDragon;