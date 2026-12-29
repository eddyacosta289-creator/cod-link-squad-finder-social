import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  Camera,
  CameraOff,
  Crown,
  Headphones,
  HeadphoneOff,
  Maximize2,
  Mic,
  MicOff,
  Minimize2,
  Radio,
  UserMinus,
  Users,
  Volume2,
} from 'lucide-react';
import { useProfilePhotoViewer } from '../context/ProfilePhotoViewerContext';
import { CODLINK_ASSETS } from '../data/assetRegistry';
import { supabase } from '../lib/supabase';
import {
  FOUNDER_BADGE_LABEL,
  isFounderEmail,
  isFounderGamerTag,
  isVipActive,
} from '../services/sessionService';
import {
  MAX_SQUAD_MEMBERS,
  updateSquadMemberMediaStateInSupabase,
} from '../services/tacticalSquadService';
import {
  attachTrackToPeerTransceiver,
  ensureSendRecvTransceivers,
  formatRtcMediaError,
  getSquadRtcChannelName,
  requestLocalAudioTrack,
  requestLocalVideoTrack,
  RTC_CONFIGURATION,
  RtcPeerMediaState,
  RtcSignalEnvelope,
  startVoiceActivityMonitor,
} from '../services/webrtcService';
import {
  OtherPlayerProfile,
  TacticalSquad,
  UserProfile,
} from '../types/codlink';
import { OperatorAvatar } from './OperatorAvatar';
import { VerifiedCreatorBadge } from './VerifiedCreatorBadge';

interface SquadVoiceVideoRoomProps {
  squad: TacticalSquad;
  currentUser: UserProfile;
  extraPlayersById: Record<string, OtherPlayerProfile>;
  isMemberOfSquad: boolean;
  isLeaderOfSquad: boolean;
  busyRemoveAction?: string | null;
  onVisitPlayer: (player: OtherPlayerProfile) => void;
  onRemoveMember?: (squad: TacticalSquad, userId: string) => void;
}

const RtcVideoElement: React.FC<{
  stream: MediaStream | null;
  mirror?: boolean;
}> = ({ stream, mirror = false }) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    el.srcObject = stream;
    if (stream) {
      el.play().catch(() => {});
    }
    return () => {
      if (el.srcObject === stream) {
        el.srcObject = null;
      }
    };
  }, [stream]);

  return (
    <video
      ref={videoRef}
      autoPlay
      playsInline
      muted
      className={`w-full h-full object-cover ${mirror ? '-scale-x-100' : ''}`}
    />
  );
};

const RtcRemoteAudioElement: React.FC<{
  peerId: string;
  stream: MediaStream | null;
  muted: boolean;
  onRegisterRef: (peerId: string, el: HTMLAudioElement | null) => void;
  onAutoplayState: (peerId: string, blocked: boolean) => void;
}> = ({ peerId, stream, muted, onRegisterRef, onAutoplayState }) => {
  const audioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    const el = audioRef.current;
    onRegisterRef(peerId, el);
    return () => onRegisterRef(peerId, null);
  }, [peerId, onRegisterRef]);

  useEffect(() => {
    const el = audioRef.current;
    if (!el) return;

    const tryAttachAndPlay = () => {
      if (el.srcObject !== stream) {
        el.srcObject = stream;
      }
      el.muted = muted;
      if (stream && !muted) {
        const playPromise = el.play();
        if (playPromise && typeof playPromise.then === 'function') {
          playPromise
            .then(() => onAutoplayState(peerId, false))
            .catch(() => onAutoplayState(peerId, true));
        }
      } else {
        onAutoplayState(peerId, false);
      }
    };

    tryAttachAndPlay();

    if (stream) {
      stream.addEventListener('addtrack', tryAttachAndPlay);
      stream.addEventListener('removetrack', tryAttachAndPlay);
    }

    return () => {
      if (stream) {
        stream.removeEventListener('addtrack', tryAttachAndPlay);
        stream.removeEventListener('removetrack', tryAttachAndPlay);
      }
      if (el.srcObject === stream) {
        el.srcObject = null;
      }
    };
  }, [peerId, stream, muted, onAutoplayState]);

  return (
    <audio
      ref={audioRef}
      autoPlay
      playsInline
      muted={muted}
      className="hidden"
    />
  );
};

export const SquadVoiceVideoRoom: React.FC<SquadVoiceVideoRoomProps> = ({
  squad,
  currentUser,
  extraPlayersById,
  isMemberOfSquad,
  isLeaderOfSquad,
  busyRemoveAction = null,
  onVisitPlayer,
  onRemoveMember,
}) => {
  const { openPhotoViewer } = useProfilePhotoViewer();
  const myInitialMember = useMemo(
    () => squad.members.find((m) => m.userId === currentUser.id),
    [squad.members, currentUser.id]
  );

  const [micOn, setMicOn] = useState(false);
  const [audioOn, setAudioOn] = useState(myInitialMember?.audioOn !== false);
  const [camOn, setCamOn] = useState(false);
  const [mediaBusy, setMediaBusy] = useState<'mic' | 'cam' | null>(null);
  const [rtcError, setRtcError] = useState('');
  const [rtcConnectedCount, setRtcConnectedCount] = useState(0);

  const [localVideoStream, setLocalVideoStream] = useState<MediaStream | null>(null);
  const [remoteStreams, setRemoteStreams] = useState<Record<string, MediaStream>>({});
  const [remoteMediaStates, setRemoteMediaStates] = useState<
    Record<string, RtcPeerMediaState>
  >({});
  const [speakingByUserId, setSpeakingByUserId] = useState<Record<string, boolean>>({});
  const [stageExpanded, setStageExpanded] = useState(false);
  const [blockedAudioPeers, setBlockedAudioPeers] = useState<
    Record<string, boolean>
  >({});

  const remoteAudioRefs = useRef<Record<string, HTMLAudioElement | null>>({});
  const registerRemoteAudioRef = useCallback(
    (peerId: string, el: HTMLAudioElement | null) => {
      remoteAudioRefs.current[peerId] = el;
    },
    []
  );
  const handleAutoplayState = useCallback(
    (peerId: string, blocked: boolean) => {
      setBlockedAudioPeers((prev) =>
        Boolean(prev[peerId]) === blocked
          ? prev
          : { ...prev, [peerId]: blocked }
      );
    },
    []
  );
  const hasBlockedAudio = useMemo(
    () => Object.values(blockedAudioPeers).some(Boolean),
    [blockedAudioPeers]
  );
  const handleUnlockAllRemoteAudio = useCallback(() => {
    Object.entries(remoteAudioRefs.current).forEach(([peerId, el]) => {
      if (!el) return;
      el.muted = false;
      el.play()
        .then(() => handleAutoplayState(peerId, false))
        .catch(() => handleAutoplayState(peerId, true));
    });
  }, [handleAutoplayState]);

  const localAudioTrackRef = useRef<MediaStreamTrack | null>(null);
  const localVideoTrackRef = useRef<MediaStreamTrack | null>(null);
  const localVoiceMonitorCleanupRef = useRef<(() => void) | null>(null);
  const remoteVoiceMonitorCleanupRef = useRef<Record<string, () => void>>({});
  const peerConnectionsRef = useRef<Record<string, RTCPeerConnection>>({});
  const pendingIceRef = useRef<Record<string, RTCIceCandidateInit[]>>({});
  const makingOfferRef = useRef<Record<string, boolean>>({});
  const channelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);
  const mediaStateRef = useRef<RtcPeerMediaState>({
    micOn: false,
    audioOn: true,
    camOn: false,
  });

  mediaStateRef.current = { micOn, audioOn, camOn };

  const syncConnectedCount = useCallback(() => {
    const active = Object.values(peerConnectionsRef.current).filter(
      (pc) =>
        pc.connectionState === 'connected' ||
        pc.iceConnectionState === 'connected' ||
        pc.iceConnectionState === 'completed'
    ).length;
    setRtcConnectedCount(active);
  }, []);

  const broadcastMediaState = useCallback(
    (nextState: RtcPeerMediaState) => {
      const channel = channelRef.current;
      if (!channel) return;
      channel
        .send({
          type: 'broadcast',
          event: 'media-state',
          payload: {
            userId: currentUser.id,
            ...nextState,
          },
        })
        .catch(() => {});
      channel
        .track({
          userId: currentUser.id,
          ...nextState,
        })
        .catch(() => {});
    },
    [currentUser.id]
  );

  const closePeerConnection = useCallback(
    (peerId: string) => {
      const pc = peerConnectionsRef.current[peerId];
      if (pc) {
        try {
          pc.ontrack = null;
          pc.onicecandidate = null;
          pc.onconnectionstatechange = null;
          pc.oniceconnectionstatechange = null;
          pc.close();
        } catch {
          // ignore
        }
        delete peerConnectionsRef.current[peerId];
      }
      delete pendingIceRef.current[peerId];
      delete makingOfferRef.current[peerId];

      const stopMonitor = remoteVoiceMonitorCleanupRef.current[peerId];
      if (stopMonitor) {
        stopMonitor();
        delete remoteVoiceMonitorCleanupRef.current[peerId];
      }

      setRemoteStreams((prev) => {
        if (!prev[peerId]) return prev;
        const next = { ...prev };
        delete next[peerId];
        return next;
      });
      setSpeakingByUserId((prev) => {
        if (!prev[peerId]) return prev;
        const next = { ...prev };
        delete next[peerId];
        return next;
      });
      syncConnectedCount();
    },
    [syncConnectedCount]
  );

  const getOrCreatePeerConnection = useCallback(
    (peerId: string): RTCPeerConnection => {
      const existing = peerConnectionsRef.current[peerId];
      if (existing && existing.signalingState !== 'closed') {
        return existing;
      }

      const pc = new RTCPeerConnection(RTC_CONFIGURATION);
      peerConnectionsRef.current[peerId] = pc;
      const remoteStream = new MediaStream();

      ensureSendRecvTransceivers(
        pc,
        localAudioTrackRef.current,
        localVideoTrackRef.current
      );

      pc.ontrack = (event) => {
        const track = event.track;
        if (!track) return;

        const existingSameKind = remoteStream
          .getTracks()
          .filter((t) => t.kind === track.kind && t.id !== track.id);
        for (const oldTrack of existingSameKind) {
          remoteStream.removeTrack(oldTrack);
        }
        if (!remoteStream.getTracks().some((t) => t.id === track.id)) {
          remoteStream.addTrack(track);
        }

        const clonedStream = new MediaStream(remoteStream.getTracks());
        setRemoteStreams((prev) => ({
          ...prev,
          [peerId]: clonedStream,
        }));

        if (track.kind === 'audio') {
          const prevMonitor = remoteVoiceMonitorCleanupRef.current[peerId];
          if (prevMonitor) prevMonitor();
          const audioOnlyStream = new MediaStream([track]);
          remoteVoiceMonitorCleanupRef.current[peerId] = startVoiceActivityMonitor(
            audioOnlyStream,
            (speaking) => {
              setSpeakingByUserId((prev) => {
                if (Boolean(prev[peerId]) === speaking) return prev;
                return { ...prev, [peerId]: speaking };
              });
            }
          );
        }

        track.onended = () => {
          const refreshed = new MediaStream(
            remoteStream.getTracks().filter((t) => t.readyState !== 'ended')
          );
          setRemoteStreams((prev) => ({
            ...prev,
            [peerId]: refreshed,
          }));
        };
      };

      pc.onicecandidate = (event) => {
        if (!event.candidate || !channelRef.current) return;
        const envelope: RtcSignalEnvelope = {
          from: currentUser.id,
          to: peerId,
          kind: 'ice',
          candidate: event.candidate.toJSON(),
        };
        channelRef.current
          .send({
            type: 'broadcast',
            event: 'signal',
            payload: envelope,
          })
          .catch(() => {});
      };

      const handleConnState = () => {
        syncConnectedCount();
        if (
          pc.connectionState === 'failed' ||
          pc.connectionState === 'closed'
        ) {
          closePeerConnection(peerId);
        }
      };

      pc.onconnectionstatechange = handleConnState;
      pc.oniceconnectionstatechange = handleConnState;

      return pc;
    },
    [closePeerConnection, currentUser.id, syncConnectedCount]
  );

  const initiateOfferToPeer = useCallback(
    async (peerId: string) => {
      if (!channelRef.current || peerId === currentUser.id) return;
      const pc = getOrCreatePeerConnection(peerId);
      if (makingOfferRef.current[peerId] || pc.signalingState !== 'stable') {
        return;
      }

      try {
        makingOfferRef.current[peerId] = true;
        ensureSendRecvTransceivers(
          pc,
          localAudioTrackRef.current,
          localVideoTrackRef.current
        );
        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);
        if (!pc.localDescription) return;
        const envelope: RtcSignalEnvelope = {
          from: currentUser.id,
          to: peerId,
          kind: 'offer',
          sdp: pc.localDescription.toJSON(),
        };
        await channelRef.current.send({
          type: 'broadcast',
          event: 'signal',
          payload: envelope,
        });
      } catch {
        // ignore transient offer collision
      } finally {
        makingOfferRef.current[peerId] = false;
      }
    },
    [currentUser.id, getOrCreatePeerConnection]
  );

  // Sincroniza estado inicial desde squad_members cuando cambia de escuadra
  useEffect(() => {
    setRtcError('');
    setMicOn(false);
    setCamOn(false);
    setAudioOn(myInitialMember?.audioOn !== false);
  }, [squad.id]);

  // Conecta al canal Supabase Realtime squad-rtc-${squadId} cuando el usuario pertenece a esta escuadra
  useEffect(() => {
    if (!isMemberOfSquad || !squad.id || !currentUser.id) {
      return;
    }

    const channelName = getSquadRtcChannelName(squad.id);
    const channel = supabase.channel(channelName, {
      config: {
        presence: { key: currentUser.id },
        broadcast: { self: false },
      },
    });
    channelRef.current = channel;

    const handlePresenceSync = () => {
      const state = channel.presenceState<{
        userId?: string;
        micOn?: boolean;
        audioOn?: boolean;
        camOn?: boolean;
      }>();

      const activePeerIds = new Set<string>();
      const nextStates: Record<string, RtcPeerMediaState> = {};

      for (const [key, presences] of Object.entries(state)) {
        const latest = Array.isArray(presences) ? presences[presences.length - 1] : null;
        const uid = String(latest?.userId || key || '').trim();
        if (!uid || uid === currentUser.id) continue;
        activePeerIds.add(uid);
        if (latest) {
          nextStates[uid] = {
            micOn: Boolean(latest.micOn),
            audioOn: latest.audioOn !== false,
            camOn: Boolean(latest.camOn),
          };
        }
      }

      if (Object.keys(nextStates).length > 0) {
        setRemoteMediaStates((prev) => ({ ...prev, ...nextStates }));
      }

      for (const existingPeerId of Object.keys(peerConnectionsRef.current)) {
        if (!activePeerIds.has(existingPeerId)) {
          closePeerConnection(existingPeerId);
        }
      }

      for (const peerId of activePeerIds) {
        const existingPc = peerConnectionsRef.current[peerId];
        if (!existingPc && currentUser.id < peerId) {
          initiateOfferToPeer(peerId).catch(() => {});
        } else if (!existingPc) {
          getOrCreatePeerConnection(peerId);
        }
      }
    };

    channel
      .on('presence', { event: 'sync' }, handlePresenceSync)
      .on('presence', { event: 'join' }, ({ key, newPresences }) => {
        const latest = Array.isArray(newPresences)
          ? (newPresences[newPresences.length - 1] as {
              userId?: string;
              micOn?: boolean;
              audioOn?: boolean;
              camOn?: boolean;
            })
          : undefined;
        const peerId = String(latest?.userId || key || '').trim();
        if (!peerId || peerId === currentUser.id) return;
        if (latest) {
          setRemoteMediaStates((prev) => ({
            ...prev,
            [peerId]: {
              micOn: Boolean(latest.micOn),
              audioOn: latest.audioOn !== false,
              camOn: Boolean(latest.camOn),
            },
          }));
        }
        if (currentUser.id < peerId) {
          initiateOfferToPeer(peerId).catch(() => {});
        } else {
          getOrCreatePeerConnection(peerId);
        }
      })
      .on('presence', { event: 'leave' }, ({ key, leftPresences }) => {
        const latest = Array.isArray(leftPresences)
          ? (leftPresences[0] as { userId?: string })
          : undefined;
        const peerId = String(latest?.userId || key || '').trim();
        if (peerId && peerId !== currentUser.id) {
          closePeerConnection(peerId);
        }
      })
      .on('broadcast', { event: 'media-state' }, ({ payload }) => {
        if (!payload || typeof payload !== 'object') return;
        const data = payload as {
          userId?: string;
          micOn?: boolean;
          audioOn?: boolean;
          camOn?: boolean;
        };
        if (!data.userId || data.userId === currentUser.id) return;
        setRemoteMediaStates((prev) => ({
          ...prev,
          [data.userId!]: {
            micOn: Boolean(data.micOn),
            audioOn: data.audioOn !== false,
            camOn: Boolean(data.camOn),
          },
        }));
        if (!data.micOn) {
          setSpeakingByUserId((prev) => ({
            ...prev,
            [data.userId!]: false,
          }));
        }
      })
      .on('broadcast', { event: 'peer-ready' }, ({ payload }) => {
        const from = (payload as { userId?: string } | undefined)?.userId;
        if (!from || from === currentUser.id) return;
        if (currentUser.id < from) {
          initiateOfferToPeer(from).catch(() => {});
        }
      })
      .on('broadcast', { event: 'signal' }, async ({ payload }) => {
        if (!payload || typeof payload !== 'object') return;
        const envelope = payload as RtcSignalEnvelope;
        if (envelope.to && envelope.to !== currentUser.id) return;
        const peerId = envelope.from;
        if (!peerId || peerId === currentUser.id) return;

        const pc = getOrCreatePeerConnection(peerId);

        try {
          if (envelope.kind === 'offer' && envelope.sdp) {
            const isPolite = currentUser.id > peerId;
            const offerCollision =
              makingOfferRef.current[peerId] || pc.signalingState !== 'stable';

            if (offerCollision && !isPolite) {
              return;
            }
            if (offerCollision && isPolite) {
              await Promise.all([
                pc.setLocalDescription({ type: 'rollback' }).catch(() => {}),
                pc.setRemoteDescription(new RTCSessionDescription(envelope.sdp)),
              ]);
            } else {
              await pc.setRemoteDescription(
                new RTCSessionDescription(envelope.sdp)
              );
            }

            ensureSendRecvTransceivers(
              pc,
              localAudioTrackRef.current,
              localVideoTrackRef.current
            );

            const queued = pendingIceRef.current[peerId] ?? [];
            delete pendingIceRef.current[peerId];
            for (const cand of queued) {
              await pc.addIceCandidate(new RTCIceCandidate(cand)).catch(() => {});
            }

            const answer = await pc.createAnswer();
            await pc.setLocalDescription(answer);
            if (pc.localDescription && channelRef.current) {
              const reply: RtcSignalEnvelope = {
                from: currentUser.id,
                to: peerId,
                kind: 'answer',
                sdp: pc.localDescription.toJSON(),
              };
              await channelRef.current.send({
                type: 'broadcast',
                event: 'signal',
                payload: reply,
              });
            }
          } else if (envelope.kind === 'answer' && envelope.sdp) {
            if (pc.signalingState === 'have-local-offer') {
              await pc.setRemoteDescription(
                new RTCSessionDescription(envelope.sdp)
              );
              const queued = pendingIceRef.current[peerId] ?? [];
              delete pendingIceRef.current[peerId];
              for (const cand of queued) {
                await pc.addIceCandidate(new RTCIceCandidate(cand)).catch(() => {});
              }
            }
          } else if (envelope.kind === 'ice' && envelope.candidate) {
            if (pc.remoteDescription && pc.remoteDescription.type) {
              await pc
                .addIceCandidate(new RTCIceCandidate(envelope.candidate))
                .catch(() => {});
            } else {
              const list = pendingIceRef.current[peerId] ?? [];
              list.push(envelope.candidate);
              pendingIceRef.current[peerId] = list;
            }
          }
        } catch {
          // ignore stale/out-of-order signaling packet
        }
      })
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          channel
            .track({
              userId: currentUser.id,
              ...mediaStateRef.current,
            })
            .catch(() => {});
          channel
            .send({
              type: 'broadcast',
              event: 'peer-ready',
              payload: { userId: currentUser.id },
            })
            .catch(() => {});
        }
      });

    return () => {
      if (localVoiceMonitorCleanupRef.current) {
        localVoiceMonitorCleanupRef.current();
        localVoiceMonitorCleanupRef.current = null;
      }
      if (localAudioTrackRef.current) {
        localAudioTrackRef.current.stop();
        localAudioTrackRef.current = null;
      }
      if (localVideoTrackRef.current) {
        localVideoTrackRef.current.stop();
        localVideoTrackRef.current = null;
      }
      setLocalVideoStream(null);
      setSpeakingByUserId({});

      for (const peerId of Object.keys(peerConnectionsRef.current)) {
        closePeerConnection(peerId);
      }

      updateSquadMemberMediaStateInSupabase({
        squadId: squad.id,
        userId: currentUser.id,
        micOn: false,
        camOn: false,
      }).catch(() => {});

      channelRef.current = null;
      supabase.removeChannel(channel);
    };
  }, [
    closePeerConnection,
    currentUser.id,
    getOrCreatePeerConnection,
    initiateOfferToPeer,
    isMemberOfSquad,
    squad.id,
  ]);

  const handleToggleMic = async () => {
    if (!isMemberOfSquad || mediaBusy === 'mic') return;
    setRtcError('');

    if (micOn) {
      if (localVoiceMonitorCleanupRef.current) {
        localVoiceMonitorCleanupRef.current();
        localVoiceMonitorCleanupRef.current = null;
      }
      if (localAudioTrackRef.current) {
        localAudioTrackRef.current.stop();
        localAudioTrackRef.current = null;
      }
      for (const pc of Object.values(peerConnectionsRef.current)) {
        attachTrackToPeerTransceiver(pc, 'audio', null);
      }
      setMicOn(false);
      setSpeakingByUserId((prev) => ({ ...prev, [currentUser.id]: false }));
      const nextState: RtcPeerMediaState = {
        micOn: false,
        audioOn,
        camOn,
      };
      broadcastMediaState(nextState);
      updateSquadMemberMediaStateInSupabase({
        squadId: squad.id,
        userId: currentUser.id,
        micOn: false,
      }).catch(() => {});
      return;
    }

    setMediaBusy('mic');
    try {
      const track = await requestLocalAudioTrack();
      localAudioTrackRef.current = track;

      for (const pc of Object.values(peerConnectionsRef.current)) {
        attachTrackToPeerTransceiver(pc, 'audio', track);
      }

      if (localVoiceMonitorCleanupRef.current) {
        localVoiceMonitorCleanupRef.current();
      }
      localVoiceMonitorCleanupRef.current = startVoiceActivityMonitor(
        new MediaStream([track]),
        (speaking) => {
          setSpeakingByUserId((prev) => {
            if (Boolean(prev[currentUser.id]) === speaking) return prev;
            return { ...prev, [currentUser.id]: speaking };
          });
        }
      );

      setMicOn(true);
      const nextState: RtcPeerMediaState = {
        micOn: true,
        audioOn,
        camOn,
      };
      broadcastMediaState(nextState);
      updateSquadMemberMediaStateInSupabase({
        squadId: squad.id,
        userId: currentUser.id,
        micOn: true,
      }).catch(() => {});
    } catch (err) {
      setRtcError(formatRtcMediaError(err, 'audio'));
    } finally {
      setMediaBusy(null);
    }
  };

  const handleToggleAudio = () => {
    if (!isMemberOfSquad) return;
    setRtcError('');
    const nextAudio = !audioOn;
    setAudioOn(nextAudio);
    const nextState: RtcPeerMediaState = {
      micOn,
      audioOn: nextAudio,
      camOn,
    };
    broadcastMediaState(nextState);
    updateSquadMemberMediaStateInSupabase({
      squadId: squad.id,
      userId: currentUser.id,
      audioOn: nextAudio,
    }).catch(() => {});
  };

  const handleToggleCam = async () => {
    if (!isMemberOfSquad || mediaBusy === 'cam') return;
    setRtcError('');

    if (camOn) {
      if (localVideoTrackRef.current) {
        localVideoTrackRef.current.stop();
        localVideoTrackRef.current = null;
      }
      setLocalVideoStream(null);
      for (const pc of Object.values(peerConnectionsRef.current)) {
        attachTrackToPeerTransceiver(pc, 'video', null);
      }
      setCamOn(false);
      const nextState: RtcPeerMediaState = {
        micOn,
        audioOn,
        camOn: false,
      };
      broadcastMediaState(nextState);
      updateSquadMemberMediaStateInSupabase({
        squadId: squad.id,
        userId: currentUser.id,
        camOn: false,
      }).catch(() => {});
      return;
    }

    setMediaBusy('cam');
    try {
      const track = await requestLocalVideoTrack();
      localVideoTrackRef.current = track;
      setLocalVideoStream(new MediaStream([track]));

      for (const pc of Object.values(peerConnectionsRef.current)) {
        attachTrackToPeerTransceiver(pc, 'video', track);
      }

      setCamOn(true);
      const nextState: RtcPeerMediaState = {
        micOn,
        audioOn,
        camOn: true,
      };
      broadcastMediaState(nextState);
      updateSquadMemberMediaStateInSupabase({
        squadId: squad.id,
        userId: currentUser.id,
        camOn: true,
      }).catch(() => {});
    } catch (err) {
      setRtcError(formatRtcMediaError(err, 'video'));
    } finally {
      setMediaBusy(null);
    }
  };

  const maxAllowedSlots = Math.min(
    MAX_SQUAD_MEMBERS,
    Math.max(2, squad.maxMembers || MAX_SQUAD_MEMBERS)
  );
  const slotIndices = useMemo(
    () => Array.from({ length: MAX_SQUAD_MEMBERS }, (_, i) => i),
    []
  );

  return (
    <div
      className={
        stageExpanded
          ? 'fixed inset-2 sm:inset-5 z-[115] rounded-2xl bg-[#090C11] border border-[#E2A43B]/55 shadow-[0_24px_80px_rgba(0,0,0,0.85)] flex flex-col overflow-hidden'
          : 'rounded-xl bg-[#0D1015] border border-[#232A36] overflow-hidden'
      }
    >
      {/* Cabecera de sala táctica */}
      <div className="px-3.5 py-2.5 border-b border-[#1E2430] bg-[#10141B] flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2">
          <Radio
            className={`w-4 h-4 ${
              isMemberOfSquad ? 'text-emerald-400 animate-pulse' : 'text-[#8B93A1]'
            }`}
            aria-hidden="true"
          />
          <span className="text-xs font-bold text-[#F1F3F5]">
            Sala Táctica de Voz y Cámara
          </span>
          <span className="px-2 py-0.5 rounded-md bg-[#171D27] border border-[#2A3241] text-[10px] font-mono-tabular font-semibold text-[#D1D5DB]">
            {squad.members.length}/{maxAllowedSlots} espacios
          </span>
        </div>

        <div className="flex items-center gap-2">
          {isMemberOfSquad && (
            <span className="text-[11px] font-medium text-[#9CA3AF]">
              {rtcConnectedCount > 0
                ? `${rtcConnectedCount} ${
                    rtcConnectedCount === 1 ? 'compañero en vivo' : 'compañeros en vivo'
                  }`
                : 'Canal WebRTC en espera'}
            </span>
          )}
          <button
            type="button"
            onClick={() => setStageExpanded((v) => !v)}
            aria-label={stageExpanded ? 'Reducir sala' : 'Ampliar sala'}
            className="min-h-[28px] px-2 py-1 rounded-lg bg-[#1A202B] hover:bg-[#232B39] border border-[#2C3545] text-[11px] font-semibold text-[#D1D5DB] inline-flex items-center gap-1 cursor-pointer"
          >
            {stageExpanded ? (
              <Minimize2 className="w-3.5 h-3.5" />
            ) : (
              <Maximize2 className="w-3.5 h-3.5" />
            )}
            <span className="hidden sm:inline">
              {stageExpanded ? 'Reducir' : 'Ampliar'}
            </span>
          </button>
        </div>
      </div>

      {/* Audio remoto oculto controlado por botón Audio */}
      {isMemberOfSquad &&
        Object.entries(remoteStreams).map(([peerId, stream]) => (
          <RtcRemoteAudioElement
            key={`audio-${peerId}`}
            peerId={peerId}
            stream={stream}
            muted={!audioOn}
            onRegisterRef={registerRemoteAudioRef}
            onAutoplayState={handleAutoplayState}
          />
        ))}

      {isMemberOfSquad && hasBlockedAudio && audioOn && (
        <div className="px-3 pt-2.5 shrink-0">
          <button
            type="button"
            onClick={handleUnlockAllRemoteAudio}
            className="w-full min-h-[38px] px-3 py-2 rounded-xl bg-[#E2A43B] hover:bg-[#F5C451] text-[#0B0D10] text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer animate-pulse"
          >
            <Volume2 className="w-4 h-4" />
            <span>Activar audio de la sala</span>
          </button>
        </div>
      )}

      {/* Cuadrícula de 5 espacios de integrantes */}
      <div
        className={`p-3 grid gap-2.5 ${
          stageExpanded
            ? 'flex-1 min-h-[65vh] overflow-y-auto grid-cols-1 sm:grid-cols-2 lg:grid-cols-3'
            : 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-5'
        }`}
      >
        {slotIndices.map((slotIndex) => {
          const member = squad.members[slotIndex];
          const slotLocked = !member && slotIndex >= maxAllowedSlots;

          if (!member) {
            return (
              <div
                key={`empty-slot-${slotIndex}`}
                className={`rounded-xl border border-dashed p-3 min-h-[146px] flex flex-col items-center justify-center text-center gap-1.5 ${
                  slotLocked
                    ? 'bg-[#0A0C10] border-[#1B2029] opacity-55'
                    : 'bg-[#10141A] border-[#262E3B]'
                }`}
              >
                <div className="w-10 h-10 rounded-full bg-[#161B23] border border-[#252D3A] flex items-center justify-center text-[#6B7280]">
                  <Users className="w-4 h-4" aria-hidden="true" />
                </div>
                <span className="text-[11px] font-semibold text-[#8B93A1]">
                  {slotLocked
                    ? `Cupo ${slotIndex + 1} cerrado`
                    : `Espacio ${slotIndex + 1} libre`}
                </span>
                <span className="text-[10px] text-[#6B7280]">
                  {slotLocked ? 'Límite de escuadra' : 'Disponible'}
                </span>
              </div>
            );
          }

          const isSelf = member.userId === currentUser.id;
          const memberIsLeader = member.userId === squad.leaderId;
          const memberPlayer = isSelf
            ? undefined
            : member.profile ?? extraPlayersById[member.userId];
          const memberName = isSelf
            ? currentUser.gamerTag
            : memberPlayer?.gamerTag || 'Operador';
          const memberAvatar = isSelf
            ? currentUser.avatarUrl
            : memberPlayer?.avatarUrl || CODLINK_ASSETS.monedaCalavera;
          const memberGender = isSelf
            ? currentUser.gender
            : memberPlayer?.gender;
          const memberIsFounder = isSelf
            ? isFounderEmail(currentUser.email) ||
              Boolean(
                currentUser.isFounder &&
                  isFounderGamerTag(currentUser.gamerTag, currentUser.email)
              )
            : Boolean(memberPlayer?.isFounder);
          const memberIsVip = isSelf
            ? isVipActive(
                currentUser.isVip,
                currentUser.vipExpiresAt,
                memberIsFounder
              )
            : isVipActive(
                memberPlayer?.isVip,
                memberPlayer?.vipExpiresAt,
                memberIsFounder
              );
          const memberIsVerifiedCreator = isSelf
            ? Boolean(currentUser.isVerifiedCreator)
            : Boolean(memberPlayer?.isVerifiedCreator);

          const liveMedia = isSelf
            ? { micOn, audioOn, camOn }
            : remoteMediaStates[member.userId] ?? {
                micOn: Boolean(member.micOn),
                audioOn: member.audioOn !== false,
                camOn: Boolean(member.camOn),
              };

          const memberVideoStream = isSelf
            ? localVideoStream
            : remoteStreams[member.userId] ?? null;

          const hasActiveRemoteVideo = Boolean(
            liveMedia.camOn &&
              memberVideoStream &&
              memberVideoStream
                .getVideoTracks()
                .some((t) => t.readyState === 'live')
          );

          const isSpeaking = Boolean(
            liveMedia.micOn && speakingByUserId[member.userId]
          );

          return (
            <div
              key={`${squad.id}-slot-${member.userId}`}
              className={`relative rounded-xl border overflow-hidden min-h-[146px] flex flex-col justify-between transition-all ${
                isSpeaking
                  ? 'bg-[#101C16] border-emerald-400 shadow-[0_0_16px_rgba(34,197,94,0.45)]'
                  : 'bg-[#12161E] border-[#252D3B]'
              }`}
            >
              {/* Video en vivo o Avatar + Marco VIP/Creador */}
              {hasActiveRemoteVideo && memberVideoStream ? (
                <div
                  className={`relative w-full bg-black overflow-hidden ${
                    stageExpanded ? 'min-h-[220px] flex-1' : 'h-[120px]'
                  }`}
                >
                  <RtcVideoElement stream={memberVideoStream} mirror={isSelf} />
                  {isSpeaking && (
                    <span className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded bg-emerald-500/90 text-[#051B0E] text-[9px] font-bold inline-flex items-center gap-1 animate-pulse">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#051B0E]" />
                      Hablando
                    </span>
                  )}
                </div>
              ) : (
                <div className="flex-1 px-2.5 pt-3 pb-2 flex flex-col items-center justify-center gap-1.5 relative">
                  <div
                    className={`relative rounded-2xl p-1 transition-all ${
                      isSpeaking
                        ? 'ring-2 ring-emerald-400 shadow-[0_0_14px_rgba(34,197,94,0.55)] animate-pulse'
                        : memberIsVerifiedCreator && !memberIsFounder
                        ? 'ring-1 ring-[#38BDF8]/70 shadow-[0_0_10px_rgba(56,189,248,0.28)]'
                        : ''
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() =>
                        openPhotoViewer({
                          imageUrl: memberAvatar,
                          gamerTag: memberName,
                          role: isSelf ? currentUser.role : memberPlayer?.role,
                          isVip: memberIsVip,
                          isFounder: memberIsFounder,
                          isVerifiedCreator: memberIsVerifiedCreator,
                          gender: memberGender,
                        })
                      }
                      aria-label={`Ver foto de ${memberName}`}
                      className="rounded-xl cursor-zoom-in block"
                    >
                      <OperatorAvatar
                        src={memberAvatar}
                        alt={memberName}
                        isVip={memberIsVip}
                        vipExpiresAt={
                          isSelf
                            ? currentUser.vipExpiresAt
                            : memberPlayer?.vipExpiresAt
                        }
                        gender={memberGender}
                        isFounder={memberIsFounder}
                        founderFrameStyle={
                          isSelf
                            ? currentUser.founderFrameStyle
                            : memberPlayer?.founderFrameStyle
                        }
                        size="md"
                      />
                    </button>
                    {isSpeaking && (
                      <span
                        title="Hablando por micrófono"
                        className="absolute -bottom-1 -right-1 w-4 h-4 rounded-full bg-emerald-400 border-2 border-[#0D1015] flex items-center justify-center"
                      >
                        <Mic className="w-2.5 h-2.5 text-[#051B0E]" />
                      </span>
                    )}
                  </div>

                  {isSpeaking && (
                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/50 text-[9px] font-bold text-emerald-300 animate-pulse">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                      Voz activa
                    </span>
                  )}
                </div>
              )}

              {/* Botón expulsar solo para líder */}
              {isLeaderOfSquad && !memberIsLeader && onRemoveMember && (
                <button
                  type="button"
                  disabled={busyRemoveAction === `remove-${member.userId}`}
                  onClick={() => onRemoveMember(squad, member.userId)}
                  title={`Expulsar a ${memberName}`}
                  aria-label={`Expulsar a ${memberName}`}
                  className="absolute top-1.5 right-1.5 p-1 rounded-md bg-black/65 text-[#FCA5A5] hover:bg-[#2A1B1E] cursor-pointer z-10"
                >
                  <UserMinus className="w-3 h-3" />
                </button>
              )}

              {/* Pie del recuadro del integrante */}
              <div className="px-2 py-1.5 bg-[#0B0E13]/95 border-t border-[#1E2430] flex items-center justify-between gap-1">
                <button
                  type="button"
                  disabled={!memberPlayer}
                  onClick={() => memberPlayer && onVisitPlayer(memberPlayer)}
                  className={`min-w-0 flex items-center gap-1 text-left ${
                    memberPlayer ? 'hover:text-[#E2A43B] cursor-pointer' : 'cursor-default'
                  }`}
                >
                  <span className="text-[11px] font-semibold text-[#F1F3F5] truncate">
                    {memberName}
                  </span>
                  {memberIsLeader && (
                    <Crown
                      className="w-3 h-3 text-[#FBBF24] shrink-0"
                      aria-label="Líder"
                    />
                  )}
                  {memberIsFounder && (
                    <Award
                      className="w-3 h-3 text-[#FBBF24] shrink-0"
                      aria-label={FOUNDER_BADGE_LABEL}
                    />
                  )}
                  {memberIsVerifiedCreator && (
                    <VerifiedCreatorBadge size="xs" compact />
                  )}
                </button>

                <div className="flex items-center gap-1 shrink-0">
                  {liveMedia.micOn ? (
                    <Mic
                      className={`w-3 h-3 ${
                        isSpeaking ? 'text-emerald-400' : 'text-emerald-300/80'
                      }`}
                      aria-label="Micrófono encendido"
                    />
                  ) : (
                    <MicOff
                      className="w-3 h-3 text-[#6B7280]"
                      aria-label="Micrófono apagado"
                    />
                  )}
                  {!liveMedia.audioOn && (
                    <HeadphoneOff
                      className="w-3 h-3 text-[#FCA5A5]"
                      aria-label="Audio silenciado"
                    />
                  )}
                  {liveMedia.camOn && (
                    <Camera
                      className="w-3 h-3 text-[#38BDF8]"
                      aria-label="Cámara encendida"
                    />
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {rtcError && (
        <p
          role="alert"
          className="mx-3 mb-2.5 text-[11px] px-3 py-1.5 rounded-lg bg-[#2C1618] border border-[#5B2228] text-[#FCA5A5]"
        >
          {rtcError}
        </p>
      )}

      {/* Barra inferior exclusiva para miembros de la escuadra */}
      {isMemberOfSquad && (
        <div className="px-3 py-2.5 border-t border-[#1E2430] bg-[#10141B] flex flex-wrap items-center justify-center sm:justify-between gap-2">
          <span className="text-[11px] text-[#8B93A1] hidden sm:inline">
            Controles de escuadra en vivo
          </span>
          <div className="flex flex-wrap items-center justify-center gap-2 w-full sm:w-auto">
            <button
              type="button"
              disabled={mediaBusy === 'mic'}
              onClick={() => handleToggleMic()}
              className={`min-h-[36px] px-3 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                micOn
                  ? 'bg-emerald-500/20 border-emerald-400/60 text-emerald-300 hover:bg-emerald-500/30'
                  : 'bg-[#171C25] border-[#2A3241] text-[#D1D5DB] hover:border-[#3A4558]'
              }`}
            >
              {micOn ? (
                <Mic className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <MicOff className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span>
                {mediaBusy === 'mic'
                  ? 'Conectando...'
                  : micOn
                  ? 'Micrófono ON'
                  : 'Micrófono'}
              </span>
            </button>

            <button
              type="button"
              onClick={handleToggleAudio}
              className={`min-h-[36px] px-3 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                audioOn
                  ? 'bg-[#E2A43B]/15 border-[#E2A43B]/50 text-[#FBBF24] hover:bg-[#E2A43B]/25'
                  : 'bg-[#261619] border-[#5B2228] text-[#FCA5A5] hover:bg-[#341D21]'
              }`}
            >
              {audioOn ? (
                <Headphones className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <HeadphoneOff className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span>{audioOn ? 'Audio ON' : 'Audio OFF'}</span>
            </button>

            <button
              type="button"
              disabled={mediaBusy === 'cam'}
              onClick={() => handleToggleCam()}
              className={`min-h-[36px] px-3 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                camOn
                  ? 'bg-sky-500/20 border-sky-400/60 text-sky-300 hover:bg-sky-500/30'
                  : 'bg-[#171C25] border-[#2A3241] text-[#D1D5DB] hover:border-[#3A4558]'
              }`}
            >
              {camOn ? (
                <Camera className="w-3.5 h-3.5" aria-hidden="true" />
              ) : (
                <CameraOff className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              <span>
                {mediaBusy === 'cam'
                  ? 'Abriendo...'
                  : camOn
                  ? 'Cámara ON'
                  : 'Cámara'}
              </span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
