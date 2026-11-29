import React, { useState, useEffect, useRef } from "react";
import { FaPhoneSlash, FaMicrophone, FaMicrophoneSlash } from "react-icons/fa";
import { db } from "../firebase";
import { doc, updateDoc, onSnapshot, collection, addDoc, getDoc } from "firebase/firestore";

const servers = {
  iceServers: [
    { urls: ["stun:stun1.l.google.com:19302", "stun:stun2.l.google.com:19302"] },
  ],
  iceCandidatePoolSize: 10,
};

const CallScreen = ({ callData, user, onEndCall }) => {
  const [isMuted, setIsMuted] = useState(false);
  const [timer, setTimer] = useState(0);
  const [currentStatus, setCurrentStatus] = useState(callData.status);

  const pc = useRef(null);
  const localStream = useRef(null);
  const remoteStream = useRef(new MediaStream());
  const remoteAudioRef = useRef(new Audio());

  useEffect(() => {
    if (!pc.current) {
        pc.current = new RTCPeerConnection(servers);
    }
    setupWebRTC();

    const unsub = onSnapshot(doc(db, "calls", callData.id), async (snapshot) => {
      const data = snapshot.data();
      if (!data || !pc.current || pc.current.signalingState === "closed") return;

      setCurrentStatus(data.status);
      if (data.status === "accepted" && !pc.current.currentRemoteDescription && user.uid === data.callerId) {
        if (data.answer) {
          const remoteDesc = new RTCSessionDescription(data.answer);
          await pc.current.setRemoteDescription(remoteDesc);
        }
      }
      if (data.status === "ended") { cleanup(); onEndCall(); }
    });

    return () => { cleanup(); unsub(); };
  }, []);

  const setupWebRTC = async () => {
    try {
      // මෙන්න මෙතන තමයි Echo Cancellation එකතු කරන්නේ
      localStream.current = await navigator.mediaDevices.getUserMedia({ 
        audio: {
            echoCancellation: true, // දෝංකාරය නැති කිරීමට
            noiseSuppression: true, // අනවශ්‍ය ශබ්ද ඉවත් කිරීමට
            autoGainControl: true   // හඬ පාලනය කිරීමට
        }, 
        video: false 
      });
      
      if (!pc.current || pc.current.signalingState === "closed") return;

      localStream.current.getTracks().forEach((track) => {
        pc.current.addTrack(track, localStream.current);
      });

      pc.current.ontrack = (event) => {
        event.streams[0].getTracks().forEach((track) => {
          remoteStream.current.addTrack(track);
        });
        remoteAudioRef.current.srcObject = remoteStream.current;
        // ස්පීකරයෙන් එන ශබ්දය මයික්‍රොෆෝනයට ලේසියෙන් අහුනොවන්න VOLUME එක පොඩ්ඩක් අඩු කරන්නත් පුළුවන්
        remoteAudioRef.current.volume = 0.9; 
        remoteAudioRef.current.play().catch(e => console.log("Audio play error", e));
      };

      const callRef = doc(db, "calls", callData.id);
      const offerCandidates = collection(callRef, "offerCandidates");
      const answerCandidates = collection(callRef, "answerCandidates");

      pc.current.onicecandidate = (event) => {
        if (event.candidate && pc.current.signalingState !== "closed") {
          const collectionRef = user.uid === callData.callerId ? offerCandidates : answerCandidates;
          addDoc(collectionRef, event.candidate.toJSON());
        }
      };

      if (user.uid === callData.callerId) {
        const offerDescription = await pc.current.createOffer();
        await pc.current.setLocalDescription(offerDescription);
        await updateDoc(callRef, { offer: { sdp: offerDescription.sdp, type: offerDescription.type } });
        onSnapshot(answerCandidates, (snapshot) => {
          snapshot.docChanges().forEach((change) => {
            if (change.type === "added" && pc.current && pc.current.signalingState !== "closed") {
              pc.current.addIceCandidate(new RTCIceCandidate(change.doc.data()));
            }
          });
        });
      } else {
        const callSnapshot = await getDoc(callRef);
        const data = callSnapshot.data();
        if (data?.offer && pc.current.signalingState !== "closed") {
          await pc.current.setRemoteDescription(new RTCSessionDescription(data.offer));
          const answerDescription = await pc.current.createAnswer();
          await pc.current.setLocalDescription(answerDescription);
          await updateDoc(callRef, { answer: { sdp: answerDescription.sdp, type: answerDescription.type }, status: "accepted" });
          onSnapshot(offerCandidates, (snapshot) => {
            snapshot.docChanges().forEach((change) => {
              if (change.type === "added" && pc.current && pc.current.signalingState !== "closed") {
                pc.current.addIceCandidate(new RTCIceCandidate(change.doc.data()));
              }
            });
          });
        }
      }
    } catch (err) { console.error("WebRTC Setup Error:", err); }
  };

  const cleanup = () => {
    if (localStream.current) localStream.current.getTracks().forEach(track => track.stop());
    if (pc.current && pc.current.signalingState !== "closed") pc.current.close();
    pc.current = null;
  };

  const endCall = async () => {
    await updateDoc(doc(db, "calls", callData.id), { status: "ended" });
    cleanup();
    onEndCall();
  };

  const formatTime = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs < 10 ? "0" : ""}${secs}`;
  };

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/80 backdrop-blur-2xl">
      <div className="w-full max-w-md bg-white/10 p-10 rounded-[60px] border border-white/20 flex flex-col items-center shadow-2xl">
        <div className="w-40 h-40 rounded-full border-4 border-white overflow-hidden mb-6 shadow-2xl relative">
          <img src={callData.otherUserPhoto || `https://api.dicebear.com/7.x/initials/svg?seed=${callData.otherUserName}`} alt="caller" className="w-full h-full object-cover"/>
        </div>
        <h2 className="text-3xl font-black text-white mb-2">{callData.otherUserName}</h2>
        <p className="text-white/60 font-bold mb-10 tracking-widest uppercase text-xs">
            {currentStatus === "ringing" ? "Connecting..." : formatTime(timer)}
        </p>
        <div className="flex gap-8">
          <button onClick={() => setIsMuted(!isMuted)} className={`w-16 h-16 rounded-full flex items-center justify-center transition-all ${isMuted ? 'bg-white text-black' : 'bg-white/10 text-white'}`}>
            {isMuted ? <FaMicrophoneSlash size={24}/> : <FaMicrophone size={24}/>}
          </button>
          <button onClick={endCall} className="w-20 h-20 rounded-full bg-rose-500 text-white flex items-center justify-center shadow-xl hover:scale-110 active:scale-90 transition-all">
            <FaPhoneSlash size={32}/>
          </button>
        </div>
      </div>
    </div>
  );
};

export default CallScreen;
