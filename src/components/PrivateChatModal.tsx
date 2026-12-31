import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  Check,
  CheckCheck,
  Clock,
  Coins,
  Crown,
  Flag,
  Gift,
  Lock,
  MessageCircle,
  MoreVertical,
  Phone,
  Share2,
  ShieldAlert,
  Trash2,
  User,
  Video,
  X,
  XCircle,
} from 'lucide-react';
import { useProfilePhotoViewer } from '../context/ProfilePhotoViewerContext';
import { getRankById } from '../data/ranks';
import { supabase } from '../lib/supabase';
import {
  fetchPublicProfileById,
  isPlaceholderOperatorName,
} from '../services/presenceService';
import { extractPurchaseRequestFromMessageText } from '../services/purchaseRequestsService';
import {
  FOUNDER_BADGE_LABEL,
  isFounderEmail,
  isFounderGamerTag,
  isStrictFounderAccount,
  isVipActive,
} from '../services/sessionService';
import { checkUsersBlockedForCall } from '../services/tacticalSquadService';
import {
  attachTrackToPeerTransceiver,
  ensureSendRecvTransceivers,
  formatRtcMediaError,
  getPrivateCallRoomChannelName,
  PrivateCallInboxPayload,
  requestLocalAudioTrack,
  requestLocalVideoTrack,
  RTC_CONFIGURATION,
  RtcSignalEnvelope,
  sendPrivateCallInboxSignal,
  startVoiceActivityMonitor,
} from '../services/webrtcService';
import {
  ChatMessage,
  ChatMessageReactionSummary,
  ChatReactionType,
  FriendshipStatus,
  IncomingPrivateCall,
  OtherPlayerProfile,
  PrivateCallMode,
  PurchaseRequestRecord,
  UserProfile,
  VoiceNoteMeta,
} from '../types/codlink';
import {
  ChatReactionCounters,
  ChatReactionPicker,
  ChatReactionTriggerButton,
} from './ChatMessageReactions';
import { OperatorAvatar } from './OperatorAvatar';
import { PrivateCallPanel, PrivateCallStatus } from './PrivateCallPanel';
import { RankEmblem } from './RankEmblem';
import { VerifiedCreatorBadge } from './VerifiedCreatorBadge';
import {
  ChatImageBubble,
  ChatImageLightbox,
  VoiceChatBar,
  VoiceNotePlayer,
} from './VoiceChatControls';
import { ReportUserModal } from './ReportUserModal';

interface PrivateChatModalProps {
  targetPlayer: OtherPlayerProfile;
  currentUser: UserProfile;
  friendshipStatus: FriendshipStatus;
  messages: ChatMessage[];
  messageReactions?: Record<string, ChatMessageReactionSummary>;
  purchaseRequests?: PurchaseRequestRecord[];
  initialDraft?: string;
  onSendMessage: (
    text: string,
    voiceNote?: VoiceNoteMeta,
    imageUrl?: string
  ) => void;
  onApprovePurchaseRequest?: (
    req: PurchaseRequestRecord
  ) => Promise<{ ok: boolean; message: string }>;
  onMarkPurchasePending?: (
    req: PurchaseRequestRecord
  ) => Promise<{ ok: boolean; message: string }>;
  onCancelPurchaseRequest?: (
    req: PurchaseRequestRecord
  ) => Promise<{ ok: boolean; message: string }>;
  onToggleMessageReaction?: (
    msg: ChatMessage,
    reaction: ChatReactionType
  ) => void;
  onDeleteMessage?: (msg: ChatMessage) => Promise<boolean> | void;
  onBlockAndReport?: (
    player: OtherPlayerProfile,
    reason: string
  ) => Promise<void> | void;
  blockedIds?: string[];
  incomingCall?: IncomingPrivateCall | null;
  autoAcceptCall?: IncomingPrivateCall | null;
  onClearIncomingCall?: (callId?: string) => void;
  onVisitProfile: () => void;
  onOpenSendGift: () => void;
  onMarkMessagesAsRead?: (peerId: string) => void;
  onResolvedPeerProfile?: (player: OtherPlayerProfile) => void;
  onClose: () => void;
}

const QUICK_REPLIES = [
  '¿Armamos Ranked ahora?',
  '¿Te falta uno en escuadra?',
  '¡Buena partida!',
];

const BLOCK_REASONS = [
  'Acoso o lenguaje tóxico',
  'Spam o enlaces sospechosos',
  'Comportamiento antideportivo',
];

export const PrivateChatModal: React.FC<PrivateChatModalProps> = ({
  targetPlayer: targetPlayerProp,
  currentUser,
  friendshipStatus,
  messages,
  messageReactions = {},
  purchaseRequests = [],
  initialDraft = '',
  onSendMessage,
  onApprovePurchaseRequest,
  onMarkPurchasePending,
  onCancelPurchaseRequest,
  onToggleMessageReaction,
  onDeleteMessage,
  onBlockAndReport,
  blockedIds = [],
  incomingCall = null,
  autoAcceptCall = null,
  onClearIncomingCall,
  onVisitProfile,
  onOpenSendGift,
  onMarkMessagesAsRead,
  onResolvedPeerProfile,
  onClose,
}) => {
  const { openPhotoViewer } = useProfilePhotoViewer();
  const peerId = targetPlayerProp.id;
  const resolvedPeerByIdRef = useRef<Record<string, OtherPlayerProfile>>({});
  const onResolvedPeerProfileRef = useRef(onResolvedPeerProfile);
  onResolvedPeerProfileRef.current = onResolvedPeerProfile;
  const [resolvedPeer, setResolvedPeer] = useState<OtherPlayerProfile | null>(
    () =>
      !isPlaceholderOperatorName(targetPlayerProp.gamerTag)
        ? targetPlayerProp
        : null
  );

  // Resolver perfil real del interlocutor desde profiles por id sin sobrescribir con "Operador"
  useEffect(() => {
    const cached = resolvedPeerByIdRef.current[peerId];
    const propHasRealName = !isPlaceholderOperatorName(targetPlayerProp.gamerTag);
    const cachedHasRealName =
      Boolean(cached) && !isPlaceholderOperatorName(cached?.gamerTag);

    if (propHasRealName) {
      const mergedProp: OtherPlayerProfile = cached
        ? { ...cached, ...targetPlayerProp, gamerTag: targetPlayerProp.gamerTag }
        : targetPlayerProp;
      resolvedPeerByIdRef.current[peerId] = mergedProp;
      setResolvedPeer((prev) =>
        prev?.id === peerId &&
        !isPlaceholderOperatorName(prev.gamerTag) &&
        prev.gamerTag === mergedProp.gamerTag
          ? prev
          : mergedProp
      );
    } else if (cachedHasRealName && cached) {
      setResolvedPeer((prev) =>
        prev?.id === peerId && prev.gamerTag === cached.gamerTag ? prev : cached
      );
    } else {
      setResolvedPeer((prev) =>
        prev?.id === peerId && !isPlaceholderOperatorName(prev.gamerTag)
          ? prev
          : null
      );
    }

    const needsFetch = !propHasRealName && !cachedHasRealName;
    if (!needsFetch || !peerId) return;

    let active = true;
    fetchPublicProfileById(peerId)
      .then((fetched) => {
        if (!active || !fetched) return;
        const currentCached = resolvedPeerByIdRef.current[peerId];
        const fetchedHasRealName = !isPlaceholderOperatorName(fetched.gamerTag);
        const safeName = fetchedHasRealName
          ? fetched.gamerTag
          : !isPlaceholderOperatorName(currentCached?.gamerTag)
          ? currentCached!.gamerTag
          : !isPlaceholderOperatorName(targetPlayerProp.gamerTag)
          ? targetPlayerProp.gamerTag
          : 'Operador';
        const merged: OtherPlayerProfile = {
          ...targetPlayerProp,
          ...(currentCached?.id === peerId ? currentCached : {}),
          ...fetched,
          gamerTag: safeName,
        };
        resolvedPeerByIdRef.current[peerId] = merged;
        setResolvedPeer(merged);
        if (fetchedHasRealName) {
          onResolvedPeerProfileRef.current?.(merged);
        }
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [peerId, targetPlayerProp.gamerTag]);

  const targetPlayer = useMemo<OtherPlayerProfile>(() => {
    const cached =
      resolvedPeer?.id === peerId
        ? resolvedPeer
        : resolvedPeerByIdRef.current[peerId];
    const incomingRealName = messages.find(
      (m) => m.senderId === peerId && !isPlaceholderOperatorName(m.senderName)
    )?.senderName;

    const resolvedName = !isPlaceholderOperatorName(cached?.gamerTag)
      ? cached!.gamerTag
      : !isPlaceholderOperatorName(targetPlayerProp.gamerTag)
      ? targetPlayerProp.gamerTag
      : incomingRealName || 'Operador';

    if (cached) {
      return {
        ...targetPlayerProp,
        ...cached,
        gamerTag: resolvedName,
        avatarUrl: cached.avatarUrl || targetPlayerProp.avatarUrl,
      };
    }

    return {
      ...targetPlayerProp,
      gamerTag: resolvedName,
    };
  }, [peerId, resolvedPeer, targetPlayerProp, messages]);

  const [draft, setDraft] = useState(initialDraft);
  const [expandedImageUrl, setExpandedImageUrl] = useState<string | null>(null);
  const [openReactionMsgId, setOpenReactionMsgId] = useState<string | null>(
    null
  );
  const [confirmDeleteMsgId, setConfirmDeleteMsgId] = useState<string | null>(
    null
  );
  const [deletingMsgId, setDeletingMsgId] = useState<string | null>(null);
  const [copiedShareMsgId, setCopiedShareMsgId] = useState<string | null>(null);
  const [blockPanelOpen, setBlockPanelOpen] = useState(false);
  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const moreMenuRef = useRef<HTMLDivElement | null>(null);
  const [blockReason, setBlockReason] = useState(BLOCK_REASONS[0]);
  const [blockingUser, setBlockingUser] = useState(false);
  const [purchaseActionBusyId, setPurchaseActionBusyId] = useState<string | null>(
    null
  );
  const [purchaseFeedbackById, setPurchaseFeedbackById] = useState<
    Record<string, { ok: boolean; message: string }>
  >({});

  useEffect(() => {
    if (!moreMenuOpen) return;
    const handleOutsideClick = (e: MouseEvent) => {
      if (
        moreMenuRef.current &&
        !moreMenuRef.current.contains(e.target as Node)
      ) {
        setMoreMenuOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMoreMenuOpen(false);
    };
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleKey);
    };
  }, [moreMenuOpen]);

  // Estado de Llamada de Voz y Videollamada WebRTC 1 a 1
  const [callStatus, setCallStatus] = useState<PrivateCallStatus>('idle');
  const [callMode, setCallMode] = useState<PrivateCallMode>('voice');
  const [callCollapsed, setCallCollapsed] = useState(false);
  const [callElapsedSec, setCallElapsedSec] = useState(0);
  const [micOn, setMicOn] = useState(false);
  const [audioOn, setAudioOn] = useState(true);
  const [camOn, setCamOn] = useState(false);
  const [remoteMicOn, setRemoteMicOn] = useState(false);
  const [remoteCamOn, setRemoteCamOn] = useState(false);
  const [localSpeaking, setLocalSpeaking] = useState(false);
  const [remoteSpeaking, setRemoteSpeaking] = useState(false);
  const [mediaBusy, setMediaBusy] = useState<'mic' | 'cam' | null>(null);
  const [callError, setCallError] = useState('');
  const [callNotice, setCallNotice] = useState('');
  const [localVideoStream, setLocalVideoStream] = useState<MediaStream | null>(
    null
  );
  const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null);

  const activeCallIdRef = useRef<string | null>(null);
  const callStatusRef = useRef<PrivateCallStatus>('idle');
  callStatusRef.current = callStatus;
  const callModeRef = useRef<PrivateCallMode>('voice');
  callModeRef.current = callMode;
  const localAudioTrackRef = useRef<MediaStreamTrack | null>(null);
  const localVideoTrackRef = useRef<MediaStreamTrack | null>(null);
  const localVoiceCleanupRef = useRef<(() => void) | null>(null);
  const remoteVoiceCleanupRef = useRef<(() => void) | null>(null);
  const peerConnRef = useRef<RTCPeerConnection | null>(null);
  const pendingIceRef = useRef<RTCIceCandidateInit[]>([]);
  const makingOfferRef = useRef(false);
  const roomChannelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);
  const handledAutoAcceptIdRef = useRef<string | null>(null);

  const bottomRef = useRef<HTMLDivElement | null>(null);
  const targetRank = getRankById(targetPlayer.equippedRankId);
  const strictCurrentIsFounder = isStrictFounderAccount(currentUser);
  const currentIsFounder =
    strictCurrentIsFounder ||
    isFounderEmail(currentUser.email) ||
    Boolean(
      currentUser.isFounder &&
        isFounderGamerTag(currentUser.gamerTag, currentUser.email)
    );
  const targetIsFounder = Boolean(
    targetPlayer.isFounder || isFounderGamerTag(targetPlayer.gamerTag)
  );
  const currentIsVip = isVipActive(
    currentUser.isVip,
    currentUser.vipExpiresAt,
    currentIsFounder
  );
  const targetIsVip = isVipActive(
    targetPlayer.isVip,
    targetPlayer.vipExpiresAt,
    targetIsFounder
  );
  const isPeerBlocked =
    blockedIds.includes(targetPlayer.id) ||
    (currentUser.blockedIds ?? []).includes(targetPlayer.id);
  const isPeerBlockedRef = useRef(isPeerBlocked);
  isPeerBlockedRef.current = isPeerBlocked;

  const showTemporaryNotice = (msg: string) => {
    setCallNotice(msg);
    window.setTimeout(() => {
      setCallNotice((prev) => (prev === msg ? '' : prev));
    }, 3800);
  };

  const cleanupCallResources = (resetStatus = true) => {
    if (localVoiceCleanupRef.current) {
      localVoiceCleanupRef.current();
      localVoiceCleanupRef.current = null;
    }
    if (remoteVoiceCleanupRef.current) {
      remoteVoiceCleanupRef.current();
      remoteVoiceCleanupRef.current = null;
    }
    if (localAudioTrackRef.current) {
      localAudioTrackRef.current.stop();
      localAudioTrackRef.current = null;
    }
    if (localVideoTrackRef.current) {
      localVideoTrackRef.current.stop();
      localVideoTrackRef.current = null;
    }
    if (peerConnRef.current) {
      try {
        peerConnRef.current.ontrack = null;
        peerConnRef.current.onicecandidate = null;
        peerConnRef.current.onconnectionstatechange = null;
        peerConnRef.current.oniceconnectionstatechange = null;
        peerConnRef.current.close();
      } catch {
        // ignore
      }
      peerConnRef.current = null;
    }
    pendingIceRef.current = [];
    makingOfferRef.current = false;
    setLocalVideoStream(null);
    setRemoteStream(null);
    setMicOn(false);
    setCamOn(false);
    setAudioOn(true);
    setRemoteMicOn(false);
    setRemoteCamOn(false);
    setLocalSpeaking(false);
    setRemoteSpeaking(false);
    setCallElapsedSec(0);
    setCallCollapsed(false);
    if (resetStatus) {
      activeCallIdRef.current = null;
      setCallStatus('idle');
    }
  };

  const getOrCreateCallPeerConnection = (): RTCPeerConnection => {
    if (peerConnRef.current && peerConnRef.current.signalingState !== 'closed') {
      return peerConnRef.current;
    }

    const pc = new RTCPeerConnection(RTC_CONFIGURATION);
    peerConnRef.current = pc;
    const remoteMedia = new MediaStream();

    ensureSendRecvTransceivers(
      pc,
      localAudioTrackRef.current,
      localVideoTrackRef.current
    );

    pc.ontrack = (event) => {
      const track = event.track;
      if (!track) return;
      const oldSame = remoteMedia
        .getTracks()
        .filter((t) => t.kind === track.kind && t.id !== track.id);
      for (const oldT of oldSame) {
        remoteMedia.removeTrack(oldT);
      }
      if (!remoteMedia.getTracks().some((t) => t.id === track.id)) {
        remoteMedia.addTrack(track);
      }
      setRemoteStream(new MediaStream(remoteMedia.getTracks()));

      if (track.kind === 'audio') {
        if (remoteVoiceCleanupRef.current) {
          remoteVoiceCleanupRef.current();
        }
        remoteVoiceCleanupRef.current = startVoiceActivityMonitor(
          new MediaStream([track]),
          (speaking) => setRemoteSpeaking(speaking)
        );
      }

      track.onended = () => {
        setRemoteStream(
          new MediaStream(
            remoteMedia.getTracks().filter((t) => t.readyState !== 'ended')
          )
        );
      };
    };

    pc.onicecandidate = (event) => {
      if (!event.candidate || !roomChannelRef.current) return;
      const env: RtcSignalEnvelope = {
        from: currentUser.id,
        to: targetPlayer.id,
        callId: activeCallIdRef.current ?? undefined,
        kind: 'ice',
        candidate: event.candidate.toJSON(),
      };
      roomChannelRef.current
        .send({
          type: 'broadcast',
          event: 'dm-rtc-signal',
          payload: env,
        })
        .catch(() => {});
    };

    const handleState = () => {
      if (
        pc.connectionState === 'connected' ||
        pc.iceConnectionState === 'connected' ||
        pc.iceConnectionState === 'completed'
      ) {
        setCallStatus('active');
      } else if (pc.connectionState === 'failed' || pc.connectionState === 'closed') {
        cleanupCallResources(true);
      }
    };

    pc.onconnectionstatechange = handleState;
    pc.oniceconnectionstatechange = handleState;
    return pc;
  };

  const sendOfferForPrivateCall = async () => {
    if (!roomChannelRef.current || isPeerBlockedRef.current) return;
    const pc = getOrCreateCallPeerConnection();
    if (makingOfferRef.current || pc.signalingState !== 'stable') return;
    try {
      makingOfferRef.current = true;
      ensureSendRecvTransceivers(
        pc,
        localAudioTrackRef.current,
        localVideoTrackRef.current
      );
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      if (!pc.localDescription) return;
      const env: RtcSignalEnvelope = {
        from: currentUser.id,
        to: targetPlayer.id,
        callId: activeCallIdRef.current ?? undefined,
        kind: 'offer',
        sdp: pc.localDescription.toJSON(),
      };
      await roomChannelRef.current.send({
        type: 'broadcast',
        event: 'dm-rtc-signal',
        payload: env,
      });
    } catch {
      // ignore transient negotiation error
    } finally {
      makingOfferRef.current = false;
    }
  };

  const broadcastCallMediaState = (state: {
    micOn: boolean;
    audioOn: boolean;
    camOn: boolean;
  }) => {
    if (!roomChannelRef.current) return;
    roomChannelRef.current
      .send({
        type: 'broadcast',
        event: 'dm-media-state',
        payload: {
          userId: currentUser.id,
          ...state,
        },
      })
      .catch(() => {});
  };

  const broadcastCallControl = (
    type: PrivateCallInboxPayload['type'],
    callId: string,
    mode: PrivateCallMode
  ) => {
    const payload: PrivateCallInboxPayload = {
      type,
      callId,
      callerId: currentUser.id,
      callerName: currentUser.gamerTag,
      callerAvatar: currentUser.avatarUrl,
      calleeId: targetPlayer.id,
      mode,
      createdAt: new Date().toISOString(),
    };
    roomChannelRef.current
      ?.send({
        type: 'broadcast',
        event: 'dm-call-control',
        payload,
      })
      .catch(() => {});
    sendPrivateCallInboxSignal(targetPlayer.id, payload).catch(() => {});
  };

  useEffect(() => {
    if (callStatus !== 'active') return;
    const timer = window.setInterval(() => {
      setCallElapsedSec((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [callStatus]);

  useEffect(() => {
    if (isPeerBlocked && callStatus !== 'idle') {
      const cid = activeCallIdRef.current;
      if (cid) broadcastCallControl('call-end', cid, callMode);
      cleanupCallResources(true);
    }
  }, [isPeerBlocked]);

  useEffect(() => {
    if (
      incomingCall &&
      incomingCall.callerId === targetPlayer.id &&
      !isPeerBlocked &&
      callStatus === 'idle'
    ) {
      activeCallIdRef.current = incomingCall.callId;
      setCallMode(incomingCall.mode);
      setCallError('');
      setCallCollapsed(false);
      setCallStatus('incoming');
    }
  }, [incomingCall, targetPlayer.id, isPeerBlocked, callStatus]);

  useEffect(() => {
    if (
      autoAcceptCall &&
      autoAcceptCall.callerId === targetPlayer.id &&
      handledAutoAcceptIdRef.current !== autoAcceptCall.callId
    ) {
      handledAutoAcceptIdRef.current = autoAcceptCall.callId;
      void handleAcceptIncomingCall(autoAcceptCall);
    }
  }, [autoAcceptCall, targetPlayer.id]);

  // Suscripción al canal 1 a 1 dm-rtc-${pair} mientras el modal está abierto
  useEffect(() => {
    if (isPeerBlocked || !currentUser.id || !targetPlayer.id) return;

    const channel = supabase.channel(
      getPrivateCallRoomChannelName(currentUser.id, targetPlayer.id),
      {
        config: { broadcast: { self: false } },
      }
    );
    roomChannelRef.current = channel;

    channel
      .on('broadcast', { event: 'dm-call-control' }, async ({ payload }) => {
        if (!payload || typeof payload !== 'object') return;
        const msg = payload as PrivateCallInboxPayload;
        if (msg.callerId !== targetPlayer.id) return;
        if (isPeerBlockedRef.current) return;

        if (msg.type === 'call-invite') {
          if (callStatusRef.current === 'idle') {
            activeCallIdRef.current = msg.callId;
            setCallMode(msg.mode);
            setCallError('');
            setCallCollapsed(false);
            setCallStatus('incoming');
          }
        } else if (msg.type === 'call-accept') {
          if (
            activeCallIdRef.current === msg.callId &&
            (callStatusRef.current === 'outgoing' ||
              callStatusRef.current === 'connecting')
          ) {
            setCallStatus('connecting');
            setRemoteMicOn(true);
            setRemoteCamOn(msg.mode === 'video');
            broadcastCallMediaState({
              micOn: Boolean(localAudioTrackRef.current),
              audioOn: true,
              camOn: Boolean(localVideoTrackRef.current),
            });
            await sendOfferForPrivateCall();
          }
        } else if (msg.type === 'call-reject') {
          if (activeCallIdRef.current === msg.callId) {
            cleanupCallResources(true);
            showTemporaryNotice(`${targetPlayer.gamerTag} rechazó la llamada.`);
          }
        } else if (msg.type === 'call-cancel' || msg.type === 'call-end') {
          if (
            !activeCallIdRef.current ||
            activeCallIdRef.current === msg.callId
          ) {
            onClearIncomingCall?.(msg.callId);
            cleanupCallResources(true);
            showTemporaryNotice('Llamada finalizada.');
          }
        }
      })
      .on('broadcast', { event: 'dm-media-state' }, ({ payload }) => {
        if (!payload || typeof payload !== 'object') return;
        const data = payload as {
          userId?: string;
          micOn?: boolean;
          camOn?: boolean;
        };
        if (data.userId !== targetPlayer.id) return;
        setRemoteMicOn(Boolean(data.micOn));
        setRemoteCamOn(Boolean(data.camOn));
        if (!data.micOn) setRemoteSpeaking(false);
      })
      .on('broadcast', { event: 'dm-rtc-signal' }, async ({ payload }) => {
        if (!payload || typeof payload !== 'object' || isPeerBlockedRef.current) {
          return;
        }
        const env = payload as RtcSignalEnvelope;
        if (env.from !== targetPlayer.id) return;
        if (env.to && env.to !== currentUser.id) return;

        const pc = getOrCreateCallPeerConnection();
        try {
          if (env.kind === 'offer' && env.sdp) {
            const isPolite = currentUser.id > targetPlayer.id;
            const collision =
              makingOfferRef.current || pc.signalingState !== 'stable';
            if (collision && !isPolite) return;
            if (collision && isPolite) {
              await Promise.all([
                pc.setLocalDescription({ type: 'rollback' }).catch(() => {}),
                pc.setRemoteDescription(new RTCSessionDescription(env.sdp)),
              ]);
            } else {
              await pc.setRemoteDescription(new RTCSessionDescription(env.sdp));
            }
            ensureSendRecvTransceivers(
              pc,
              localAudioTrackRef.current,
              localVideoTrackRef.current
            );
            const queued = pendingIceRef.current;
            pendingIceRef.current = [];
            for (const c of queued) {
              await pc.addIceCandidate(new RTCIceCandidate(c)).catch(() => {});
            }
            const answer = await pc.createAnswer();
            await pc.setLocalDescription(answer);
            if (pc.localDescription && roomChannelRef.current) {
              const reply: RtcSignalEnvelope = {
                from: currentUser.id,
                to: targetPlayer.id,
                callId: activeCallIdRef.current ?? undefined,
                kind: 'answer',
                sdp: pc.localDescription.toJSON(),
              };
              await roomChannelRef.current.send({
                type: 'broadcast',
                event: 'dm-rtc-signal',
                payload: reply,
              });
            }
            setCallStatus('active');
          } else if (env.kind === 'answer' && env.sdp) {
            if (pc.signalingState === 'have-local-offer') {
              await pc.setRemoteDescription(new RTCSessionDescription(env.sdp));
              const queued = pendingIceRef.current;
              pendingIceRef.current = [];
              for (const c of queued) {
                await pc.addIceCandidate(new RTCIceCandidate(c)).catch(() => {});
              }
              setCallStatus('active');
            }
          } else if (env.kind === 'ice' && env.candidate) {
            if (pc.remoteDescription && pc.remoteDescription.type) {
              await pc
                .addIceCandidate(new RTCIceCandidate(env.candidate))
                .catch(() => {});
            } else {
              pendingIceRef.current.push(env.candidate);
            }
          }
        } catch {
          // ignore transient RTC state error
        }
      })
      .subscribe();

    return () => {
      if (activeCallIdRef.current && callStatusRef.current !== 'idle') {
        const cid = activeCallIdRef.current;
        const payload: PrivateCallInboxPayload = {
          type:
            callStatusRef.current === 'outgoing' ? 'call-cancel' : 'call-end',
          callId: cid,
          callerId: currentUser.id,
          callerName: currentUser.gamerTag,
          callerAvatar: currentUser.avatarUrl,
          calleeId: targetPlayer.id,
          mode: callModeRef.current,
          createdAt: new Date().toISOString(),
        };
        sendPrivateCallInboxSignal(targetPlayer.id, payload).catch(() => {});
      }
      cleanupCallResources(true);
      roomChannelRef.current = null;
      supabase.removeChannel(channel);
    };
  }, [currentUser.id, targetPlayer.id, isPeerBlocked]);

  const handleStartPrivateCall = async (mode: PrivateCallMode) => {
    setCallError('');
    setCallNotice('');
    if (isPeerBlocked) {
      showTemporaryNotice(
        'No es posible llamar a un usuario bloqueado.'
      );
      return;
    }
    const blockedInDb = await checkUsersBlockedForCall(
      currentUser.id,
      targetPlayer.id
    );
    if (blockedInDb) {
      showTemporaryNotice(
        'Llamada bloqueada: existe un bloqueo activo en blocked_users.'
      );
      return;
    }

    if (callStatus !== 'idle') {
      setCallCollapsed(false);
      return;
    }

    const newCallId = `call-${Date.now()}-${Math.random()
      .toString(36)
      .slice(2, 7)}`;
    activeCallIdRef.current = newCallId;
    setCallMode(mode);
    setCallCollapsed(false);
    setCallStatus('outgoing');

    try {
      const aTrack = await requestLocalAudioTrack();
      localAudioTrackRef.current = aTrack;
      setMicOn(true);
      if (localVoiceCleanupRef.current) localVoiceCleanupRef.current();
      localVoiceCleanupRef.current = startVoiceActivityMonitor(
        new MediaStream([aTrack]),
        (sp) => setLocalSpeaking(sp)
      );
    } catch (err) {
      setCallError(formatRtcMediaError(err, 'audio'));
    }

    if (mode === 'video') {
      try {
        const vTrack = await requestLocalVideoTrack();
        localVideoTrackRef.current = vTrack;
        setLocalVideoStream(new MediaStream([vTrack]));
        setCamOn(true);
      } catch (err) {
        setCallError(formatRtcMediaError(err, 'video'));
      }
    }

    getOrCreateCallPeerConnection();
    broadcastCallMediaState({
      micOn: Boolean(localAudioTrackRef.current),
      audioOn: true,
      camOn: Boolean(localVideoTrackRef.current),
    });
    broadcastCallControl('call-invite', newCallId, mode);
  };

  async function handleAcceptIncomingCall(overrideCall?: IncomingPrivateCall) {
    const callId = overrideCall?.callId || activeCallIdRef.current;
    const mode = overrideCall?.mode || callMode;
    if (!callId) return;

    setCallError('');
    setCallNotice('');
    const blockedInDb = await checkUsersBlockedForCall(
      currentUser.id,
      targetPlayer.id
    );
    if (blockedInDb || isPeerBlockedRef.current) {
      broadcastCallControl('call-reject', callId, mode);
      onClearIncomingCall?.(callId);
      cleanupCallResources(true);
      showTemporaryNotice('No se puede responder: usuario bloqueado.');
      return;
    }

    activeCallIdRef.current = callId;
    setCallMode(mode);
    setCallCollapsed(false);
    setCallStatus('connecting');
    setRemoteMicOn(true);
    setRemoteCamOn(mode === 'video');
    onClearIncomingCall?.(callId);

    try {
      const aTrack = await requestLocalAudioTrack();
      localAudioTrackRef.current = aTrack;
      setMicOn(true);
      if (localVoiceCleanupRef.current) localVoiceCleanupRef.current();
      localVoiceCleanupRef.current = startVoiceActivityMonitor(
        new MediaStream([aTrack]),
        (sp) => setLocalSpeaking(sp)
      );
    } catch (err) {
      setCallError(formatRtcMediaError(err, 'audio'));
    }

    if (mode === 'video') {
      try {
        const vTrack = await requestLocalVideoTrack();
        localVideoTrackRef.current = vTrack;
        setLocalVideoStream(new MediaStream([vTrack]));
        setCamOn(true);
      } catch (err) {
        setCallError(formatRtcMediaError(err, 'video'));
      }
    }

    getOrCreateCallPeerConnection();
    broadcastCallMediaState({
      micOn: Boolean(localAudioTrackRef.current),
      audioOn: true,
      camOn: Boolean(localVideoTrackRef.current),
    });
    broadcastCallControl('call-accept', callId, mode);
  }

  const handleRejectIncomingCall = () => {
    const cid = activeCallIdRef.current;
    if (cid) {
      broadcastCallControl('call-reject', cid, callMode);
      onClearIncomingCall?.(cid);
    }
    cleanupCallResources(true);
  };

  const handleHangupPrivateCall = () => {
    const cid = activeCallIdRef.current;
    if (cid) {
      broadcastCallControl(
        callStatus === 'outgoing' ? 'call-cancel' : 'call-end',
        cid,
        callMode
      );
      onClearIncomingCall?.(cid);
    }
    cleanupCallResources(true);
  };

  const handleToggleCallMic = async () => {
    if (mediaBusy === 'mic') return;
    setCallError('');
    if (micOn) {
      if (localVoiceCleanupRef.current) {
        localVoiceCleanupRef.current();
        localVoiceCleanupRef.current = null;
      }
      if (localAudioTrackRef.current) {
        localAudioTrackRef.current.stop();
        localAudioTrackRef.current = null;
      }
      if (peerConnRef.current) {
        attachTrackToPeerTransceiver(peerConnRef.current, 'audio', null);
      }
      setMicOn(false);
      setLocalSpeaking(false);
      broadcastCallMediaState({ micOn: false, audioOn, camOn });
      return;
    }

    setMediaBusy('mic');
    try {
      const track = await requestLocalAudioTrack();
      localAudioTrackRef.current = track;
      if (peerConnRef.current) {
        attachTrackToPeerTransceiver(peerConnRef.current, 'audio', track);
      }
      if (localVoiceCleanupRef.current) localVoiceCleanupRef.current();
      localVoiceCleanupRef.current = startVoiceActivityMonitor(
        new MediaStream([track]),
        (sp) => setLocalSpeaking(sp)
      );
      setMicOn(true);
      broadcastCallMediaState({ micOn: true, audioOn, camOn });
    } catch (err) {
      setCallError(formatRtcMediaError(err, 'audio'));
    } finally {
      setMediaBusy(null);
    }
  };

  const handleToggleCallAudio = () => {
    const nextAudio = !audioOn;
    setAudioOn(nextAudio);
    broadcastCallMediaState({ micOn, audioOn: nextAudio, camOn });
  };

  const handleToggleCallCam = async () => {
    if (mediaBusy === 'cam') return;
    setCallError('');
    if (camOn) {
      if (localVideoTrackRef.current) {
        localVideoTrackRef.current.stop();
        localVideoTrackRef.current = null;
      }
      setLocalVideoStream(null);
      if (peerConnRef.current) {
        attachTrackToPeerTransceiver(peerConnRef.current, 'video', null);
      }
      setCamOn(false);
      broadcastCallMediaState({ micOn, audioOn, camOn: false });
      return;
    }

    setMediaBusy('cam');
    try {
      const track = await requestLocalVideoTrack();
      localVideoTrackRef.current = track;
      setLocalVideoStream(new MediaStream([track]));
      if (peerConnRef.current) {
        attachTrackToPeerTransceiver(peerConnRef.current, 'video', track);
      }
      setCamOn(true);
      broadcastCallMediaState({ micOn, audioOn, camOn: true });
    } catch (err) {
      setCallError(formatRtcMediaError(err, 'video'));
    } finally {
      setMediaBusy(null);
    }
  };

  useEffect(() => {
    setDraft(initialDraft);
  }, [initialDraft, targetPlayer.id]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, targetPlayer.id]);

  const hasUnreadIncoming = messages.some(
    (m) => m.senderId === targetPlayer.id && !m.readAt
  );

  useEffect(() => {
    if (!onMarkMessagesAsRead) return;
    if (document.visibilityState === 'visible') {
      onMarkMessagesAsRead(targetPlayer.id);
    }
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        onMarkMessagesAsRead(targetPlayer.id);
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [targetPlayer.id, hasUnreadIncoming, messages.length, onMarkMessagesAsRead]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = draft.trim();
    if (!clean) return;
    onSendMessage(clean);
    setDraft('');
  };

  const handleShareMessage = async (msg: ChatMessage) => {
    const { cleanText } = extractPurchaseRequestFromMessageText(msg.text);
    const mediaUrl = msg.imageUrl || msg.voiceNote?.audioUrl;
    const shareText = cleanText
      ? cleanText
      : msg.voiceNote
      ? `Nota de voz de ${msg.senderName} en COD LINK (${msg.voiceNote.durationSec}s)`
      : msg.imageUrl
      ? `Imagen compartida por ${msg.senderName} en COD LINK`
      : 'Mensaje de COD LINK';

    const copyFallback = [cleanText, mediaUrl].filter(Boolean).join('\n') || shareText;

    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: `COD LINK · Mensaje de ${msg.senderName}`,
          text: shareText,
          ...(mediaUrl ? { url: mediaUrl } : {}),
        });
        setCopiedShareMsgId(msg.id);
        window.setTimeout(() => {
          setCopiedShareMsgId((prev) => (prev === msg.id ? null : prev));
        }, 1800);
        return;
      } catch (err) {
        if ((err as Error)?.name === 'AbortError') return;
      }
    }

    try {
      await navigator.clipboard?.writeText(copyFallback);
      setCopiedShareMsgId(msg.id);
      window.setTimeout(() => {
        setCopiedShareMsgId((prev) => (prev === msg.id ? null : prev));
      }, 1800);
    } catch {
      // ignore clipboard errors in restricted environments
    }
  };

  const handleConfirmDelete = async (msg: ChatMessage) => {
    if (!onDeleteMessage || deletingMsgId) return;
    setDeletingMsgId(msg.id);
    try {
      await onDeleteMessage(msg);
      setConfirmDeleteMsgId(null);
    } finally {
      setDeletingMsgId(null);
    }
  };

  const handleConfirmBlock = async () => {
    if (!onBlockAndReport || targetIsFounder || blockingUser) return;
    setBlockingUser(true);
    try {
      await onBlockAndReport(targetPlayer, blockReason.trim() || BLOCK_REASONS[0]);
      setBlockPanelOpen(false);
    } finally {
      setBlockingUser(false);
    }
  };

  const handlePurchaseDecision = async (
    req: PurchaseRequestRecord,
    decision: 'approve' | 'pending' | 'cancel'
  ) => {
    if (!strictCurrentIsFounder || purchaseActionBusyId) return;
    if (decision === 'approve' && req.status === 'aprobado') return;
    const handler =
      decision === 'approve'
        ? onApprovePurchaseRequest
        : decision === 'pending'
        ? onMarkPurchasePending
        : onCancelPurchaseRequest;
    if (!handler) return;

    setPurchaseActionBusyId(`${req.id}-${decision}`);
    try {
      const res = await handler(req);
      setPurchaseFeedbackById((prev) => ({
        ...prev,
        [req.id]: res,
      }));
    } finally {
      setPurchaseActionBusyId(null);
    }
  };

  return (
    <>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="private-chat-title"
        className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/75 backdrop-blur-sm p-0 sm:p-4 max-w-full overflow-x-hidden"
      >
        <div className="w-full max-w-full sm:max-w-lg bg-[#0A0D12] border-t sm:border border-[#F5C451]/35 hud-brackets rounded-t-2xl sm:rounded-xl h-[92dvh] sm:h-[580px] flex flex-col overflow-hidden shadow-[0_24px_70px_rgba(0,0,0,0.75)]">
          {/* Cabecera compacta táctica del chat privado 1 a 1 */}
          <div className="px-3 sm:px-4 py-2 sm:py-2.5 border-b border-[#253247] flex flex-col gap-2 bg-[#131822]/98 min-w-0 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0 w-full">
              <button
                type="button"
                onClick={() =>
                  openPhotoViewer({
                    imageUrl: targetPlayer.avatarUrl,
                    gamerTag: targetPlayer.gamerTag,
                    role: targetPlayer.role,
                    isVip: targetIsVip,
                    isFounder: targetIsFounder,
                    isVerifiedCreator: Boolean(targetPlayer.isVerifiedCreator),
                    gender: targetPlayer.gender,
                  })
                }
                aria-label={`Ver foto de perfil de ${targetPlayer.gamerTag}`}
                title="Ver foto de perfil"
                className="shrink-0 rounded-xl cursor-zoom-in hover:opacity-95 transition-opacity focus:outline-none focus:ring-2 focus:ring-[#E2A43B]/60"
              >
                <OperatorAvatar
                  src={targetPlayer.avatarUrl}
                  alt={targetPlayer.gamerTag}
                  isVip={targetIsVip}
                  vipExpiresAt={targetPlayer.vipExpiresAt}
                  gender={targetPlayer.gender}
                  isFounder={Boolean(targetPlayer.isFounder)}
                  founderFrameStyle={targetPlayer.founderFrameStyle}
                  size="sm"
                />
              </button>
              <button
                type="button"
                onClick={onVisitProfile}
                className="flex-1 min-w-0 text-left cursor-pointer group"
              >
                <div className="flex items-center gap-1.5 min-w-0">
                  <h2
                    id="private-chat-title"
                    className="text-sm font-semibold text-[#F1F3F5] group-hover:text-[#E2A43B] transition-colors truncate leading-tight"
                  >
                    {targetPlayer.gamerTag}
                  </h2>
                  <RankEmblem rank={targetRank} size="xs" />
                  {targetPlayer.isVerifiedCreator && (
                    <VerifiedCreatorBadge size="xs" />
                  )}
                </div>
                <div className="mt-0.5 flex items-center gap-1.5 flex-wrap min-w-0">
                  {targetPlayer.isFounder && (
                    <span className="inline-flex items-center gap-1 px-1.5 py-[1px] rounded bg-[#E2A43B]/20 border border-[#E2A43B]/45 text-[9px] font-bold text-[#FBBF24] leading-tight">
                      <Award className="w-2.5 h-2.5 shrink-0" aria-hidden="true" />
                      <span>{FOUNDER_BADGE_LABEL}</span>
                    </span>
                  )}
                  <p className="text-[11px] text-[#9CA3AF] flex items-center gap-1 min-w-0 leading-tight truncate">
                    <Lock className="w-2.5 h-2.5 text-[#E2A43B] shrink-0" aria-hidden="true" />
                    <span className="truncate">
                      Privado · {friendshipStatus === 'friends' ? 'Amigos' : targetPlayer.role}
                    </span>
                  </p>
                </div>
              </button>
            </div>

            {/* Fila única compacta de acciones principales + menú ⋮ para secundarias */}
            <div className="flex flex-nowrap items-center justify-between gap-1.5 pt-1.5 border-t border-[#222E42] w-full min-w-0">
              <div className="flex flex-nowrap items-center gap-1.5 min-w-0">
                {!isPeerBlocked && (
                  <>
                    <button
                      type="button"
                      onClick={() => handleStartPrivateCall('voice')}
                      aria-label={`Llamada de voz con ${targetPlayer.gamerTag}`}
                      title="Llamada de voz"
                      className={`min-w-[36px] min-h-[34px] w-9 h-[34px] sm:w-[38px] sm:h-9 flex items-center justify-center hud-bevel-sm border cursor-pointer transition-colors shrink-0 ${
                        callStatus !== 'idle' && callMode === 'voice'
                          ? 'bg-emerald-500/20 border-emerald-400/70 text-emerald-300'
                          : 'bg-[#0D111A] border-[#253247] text-emerald-400 hover:bg-[#162130]'
                      }`}
                    >
                      <Phone className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleStartPrivateCall('video')}
                      aria-label={`Videollamada con ${targetPlayer.gamerTag}`}
                      title="Videollamada"
                      className={`min-w-[36px] min-h-[34px] w-9 h-[34px] sm:w-[38px] sm:h-9 flex items-center justify-center hud-bevel-sm border cursor-pointer transition-colors shrink-0 ${
                        callStatus !== 'idle' && callMode === 'video'
                          ? 'bg-[#00E5FF]/20 border-[#00E5FF]/70 text-[#67E8F9]'
                          : 'bg-[#0D111A] border-[#253247] text-[#00E5FF] hover:bg-[#162130]'
                      }`}
                    >
                      <Video className="w-4 h-4" />
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={onOpenSendGift}
                  aria-label={`Enviar regalo a ${targetPlayer.gamerTag}`}
                  title="Enviar regalo"
                  className="min-w-[36px] min-h-[34px] w-9 h-[34px] sm:w-[38px] sm:h-9 flex items-center justify-center hud-bevel-sm border border-[#F5C451]/45 bg-[#1D160B] text-[#F5C451] hover:bg-[#291F0F] cursor-pointer transition-colors shrink-0"
                >
                  <Gift className="w-4 h-4" />
                </button>
              </div>

              <div className="flex flex-nowrap items-center gap-1.5 shrink-0 ml-auto">
                <div ref={moreMenuRef} className="relative shrink-0">
                  <button
                    type="button"
                    aria-label="Más opciones del chat"
                    aria-expanded={moreMenuOpen}
                    aria-haspopup="menu"
                    title="Más opciones"
                    onClick={() => setMoreMenuOpen((v) => !v)}
                    className={`min-w-[36px] min-h-[34px] w-9 h-[34px] sm:w-[38px] sm:h-9 flex items-center justify-center hud-bevel-sm border cursor-pointer transition-colors ${
                      moreMenuOpen
                        ? 'bg-[#211A0E] border-[#F5C451]/70 text-[#F5C451]'
                        : 'border-[#253247] bg-[#0D111A] text-[#CBD5E1] hover:text-[#F1F3F5] hover:bg-[#18202E]'
                    }`}
                  >
                    <MoreVertical className="w-4 h-4" aria-hidden="true" />
                  </button>

                  {moreMenuOpen && (
                    <div
                      role="menu"
                      aria-label="Acciones secundarias del chat"
                      className="absolute right-0 top-full mt-1.5 z-50 w-52 rounded-xl bg-[#0D111A] border border-[#F5C451]/35 hud-brackets shadow-2xl py-1 overflow-hidden"
                    >
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setMoreMenuOpen(false);
                          onVisitProfile();
                        }}
                        className="w-full px-3 py-2 text-left text-xs font-medium text-[#E5E7EB] hover:bg-[#222936] flex items-center gap-2 cursor-pointer transition-colors"
                      >
                        <User className="w-3.5 h-3.5 text-[#E2A43B] shrink-0" aria-hidden="true" />
                        <span>Ver perfil</span>
                      </button>

                      {!targetIsFounder && onBlockAndReport && (
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setMoreMenuOpen(false);
                            setBlockPanelOpen((v) => !v);
                          }}
                          className="w-full px-3 py-2 text-left text-xs font-medium text-[#FCA5A5] hover:bg-[#2A181C] flex items-center gap-2 cursor-pointer transition-colors"
                        >
                          <ShieldAlert className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>
                            {blockPanelOpen ? 'Ocultar bloqueo' : 'Bloquear / Moderar'}
                          </span>
                        </button>
                      )}

                      {!targetIsFounder && currentUser.id !== targetPlayer.id && (
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setMoreMenuOpen(false);
                            setReportModalOpen(true);
                          }}
                          className="w-full px-3 py-2 text-left text-xs font-medium text-[#FCA5A5] hover:bg-[#2A181C] flex items-center gap-2 cursor-pointer transition-colors"
                        >
                          <Flag className="w-3.5 h-3.5 text-[#F87171] shrink-0" aria-hidden="true" />
                          <span>Reportar usuario</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Cerrar chat privado"
                  title="Cerrar chat"
                  className="min-w-[36px] min-h-[34px] w-9 h-[34px] sm:w-[38px] sm:h-9 flex items-center justify-center hud-bevel-sm border border-[#253247] bg-[#0D111A] text-[#9CA3AF] hover:text-[#F5C451] hover:border-[#F5C451]/45 cursor-pointer transition-colors shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          {callNotice && (
            <div className="px-4 py-1.5 bg-[#151A22] border-b border-[#262E3D] text-[11px] font-medium text-[#E2A43B]">
              {callNotice}
            </div>
          )}

          <PrivateCallPanel
            status={callStatus}
            mode={callMode}
            targetPlayer={targetPlayer}
            currentUser={currentUser}
            elapsedSec={callElapsedSec}
            collapsed={callCollapsed}
            onToggleCollapse={() => setCallCollapsed((c) => !c)}
            micOn={micOn}
            audioOn={audioOn}
            camOn={camOn}
            remoteMicOn={remoteMicOn}
            remoteCamOn={remoteCamOn}
            localSpeaking={localSpeaking}
            remoteSpeaking={remoteSpeaking}
            localVideoStream={localVideoStream}
            remoteStream={remoteStream}
            mediaBusy={mediaBusy}
            errorMessage={callError}
            onAcceptIncoming={() => {
              void handleAcceptIncomingCall();
            }}
            onRejectIncoming={handleRejectIncomingCall}
            onToggleMic={() => {
              void handleToggleCallMic();
            }}
            onToggleAudio={handleToggleCallAudio}
            onToggleCam={() => {
              void handleToggleCallCam();
            }}
            onHangup={handleHangupPrivateCall}
          />

          {blockPanelOpen && !targetIsFounder && onBlockAndReport && (
            <div className="px-4 py-3 border-b border-[#4A2227] bg-[#1A1113] space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <p className="text-xs font-semibold text-[#FCA5A5] flex items-center gap-1.5">
                  <ShieldAlert className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Escudo Anti-Tóxicos · Bloquear y reportar a {targetPlayer.gamerTag}</span>
                </p>
                <button
                  type="button"
                  onClick={() => setBlockPanelOpen(false)}
                  className="text-[11px] text-[#9CA3AF] hover:text-[#F1F3F5] cursor-pointer"
                >
                  Cerrar
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {BLOCK_REASONS.map((reasonOpt) => (
                  <button
                    key={reasonOpt}
                    type="button"
                    onClick={() => setBlockReason(reasonOpt)}
                    className={`min-h-[28px] px-2.5 py-1 rounded-lg text-[11px] font-medium border cursor-pointer transition-colors ${
                      blockReason === reasonOpt
                        ? 'bg-[#3D191E] border-[#B91C1C] text-[#FECACA]'
                        : 'bg-[#120D0E] border-[#2E1E21] text-[#D1D5DB] hover:border-[#5B2A30]'
                    }`}
                  >
                    {reasonOpt}
                  </button>
                ))}
              </div>
              <input
                type="text"
                value={blockReason}
                onChange={(e) => setBlockReason(e.target.value)}
                maxLength={140}
                placeholder="Motivo del bloqueo o reporte..."
                className="w-full min-h-[36px] px-3 py-1.5 rounded-xl bg-[#0B0D10] border border-[#3B2024] text-xs text-[#F1F3F5] placeholder:text-[#6B7280] focus:outline-none focus:border-[#EF4444]"
              />
              <div className="flex flex-wrap items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setBlockPanelOpen(false)}
                  className="min-h-[34px] px-3 py-1 rounded-lg bg-[#1A1F28] border border-[#2C3442] text-xs text-[#D1D5DB] cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  disabled={blockingUser}
                  onClick={handleConfirmBlock}
                  className="min-h-[34px] px-3.5 py-1 rounded-lg bg-[#DC2626] hover:bg-[#B91C1C] disabled:opacity-50 text-xs font-semibold text-white cursor-pointer"
                >
                  {blockingUser ? 'Bloqueando...' : 'Confirmar bloqueo y reporte'}
                </button>
              </div>
            </div>
          )}

          {/* Lista de mensajes 1 a 1 */}
          <div
            onClick={() => setOpenReactionMsgId(null)}
            className="flex-1 overflow-y-auto overflow-x-hidden p-3 sm:p-4 space-y-3 bg-[#0B0D10]"
          >
            {messages.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center px-6">
                <MessageCircle
                  className="w-8 h-8 text-[#374151] mb-2"
                  aria-hidden="true"
                />
                <p className="text-sm font-medium text-[#D1D5DB]">
                  Conversación directa con {targetPlayer.gamerTag}
                </p>
                <p className="mt-1 text-xs text-[#6B7280] max-w-xs">
                  Este chat es privado 1 a 1 y se guarda en tu sesión por separado del chat grupal de escuadra.
                </p>
              </div>
            ) : (
              messages.map((msg) => {
                const isMine = msg.senderId === currentUser.id;
                const msgReactions = messageReactions[msg.id];
                const isPickerOpen = openReactionMsgId === msg.id;
                const { purchaseRequestId, cleanText } =
                  extractPurchaseRequestFromMessageText(msg.text);
                const matchedPurchase =
                  strictCurrentIsFounder && !isMine
                    ? (purchaseRequestId
                        ? purchaseRequests.find((r) => r.id === purchaseRequestId)
                        : undefined) ||
                      (msg.imageUrl
                        ? purchaseRequests.find(
                            (r) =>
                              r.receiptUrl === msg.imageUrl &&
                              r.userId === msg.senderId
                          )
                        : undefined)
                    : undefined;
                const purchaseFeedback = matchedPurchase
                  ? purchaseFeedbackById[matchedPurchase.id]
                  : undefined;

                return (
                  <div
                    key={msg.id}
                    className={`flex items-end gap-1.5 sm:gap-2 min-w-0 ${
                      isMine ? 'justify-end' : 'justify-start'
                    }`}
                  >
                    {!isMine && (
                      <button
                        type="button"
                        onClick={() =>
                          openPhotoViewer({
                            imageUrl: targetPlayer.avatarUrl,
                            gamerTag: targetPlayer.gamerTag,
                            role: targetPlayer.role,
                            isVip: targetIsVip,
                            isFounder: targetIsFounder,
                            isVerifiedCreator: Boolean(targetPlayer.isVerifiedCreator),
                            gender: targetPlayer.gender,
                          })
                        }
                        aria-label={`Ver foto de ${targetPlayer.gamerTag}`}
                        className="shrink-0 rounded-lg cursor-zoom-in"
                      >
                        <OperatorAvatar
                          src={targetPlayer.avatarUrl}
                          alt={targetPlayer.gamerTag}
                          isVip={targetIsVip}
                          vipExpiresAt={targetPlayer.vipExpiresAt}
                          gender={targetPlayer.gender}
                          isFounder={Boolean(targetPlayer.isFounder)}
                          founderFrameStyle={targetPlayer.founderFrameStyle}
                          size="xs"
                        />
                      </button>
                    )}
                    {isMine && onToggleMessageReaction && (
                      <div className="self-center">
                        <ChatReactionTriggerButton
                          isOpen={isPickerOpen}
                          onToggleOpen={() =>
                            setOpenReactionMsgId((prev) =>
                              prev === msg.id ? null : msg.id
                            )
                          }
                        />
                      </div>
                    )}
                    <div
                      className={`flex flex-col min-w-0 max-w-[74%] sm:max-w-[78%] ${
                        isMine ? 'items-end' : 'items-start'
                      }`}
                    >
                      <div
                        onClick={(e) => {
                          if (!onToggleMessageReaction) return;
                          if (
                            (e.target as HTMLElement).closest(
                              'button, a, audio'
                            )
                          ) {
                            return;
                          }
                          e.stopPropagation();
                          setOpenReactionMsgId((prev) =>
                            prev === msg.id ? null : msg.id
                          );
                        }}
                        className={`max-w-full hud-bevel-sm px-3.5 py-2.5 text-sm ${
                          onToggleMessageReaction ? 'cursor-pointer' : ''
                        } ${
                          isMine
                            ? 'bg-gradient-to-br from-[#F5C451] to-[#E5B83B] text-[#0A0D12] font-medium shadow-[0_4px_14px_rgba(245,196,81,0.18)]'
                            : 'bg-[#131822] border border-[#00E5FF]/22 text-[#F1F3F5]'
                        }`}
                      >
                        {cleanText && (
                          <p className="leading-relaxed break-words whitespace-pre-line">
                            {cleanText}
                          </p>
                        )}
                        {msg.imageUrl && (
                          <ChatImageBubble
                            imageUrl={msg.imageUrl}
                            onExpand={setExpandedImageUrl}
                            variant={isMine ? 'gold' : 'dark'}
                          />
                        )}
                        {!msg.imageUrl && matchedPurchase?.receiptUrl && (
                          <ChatImageBubble
                            imageUrl={matchedPurchase.receiptUrl}
                            onExpand={setExpandedImageUrl}
                            variant="dark"
                          />
                        )}
                        {matchedPurchase && (
                          <div
                            onClick={(e) => e.stopPropagation()}
                            className="mt-2.5 p-2.5 rounded-xl bg-[#0D1015] border border-[#E2A43B]/45 space-y-2 text-xs"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-1.5">
                              <span className="inline-flex items-center gap-1 font-bold text-[#FBBF24]">
                                {matchedPurchase.requestType === 'vip' ? (
                                  <Crown className="w-3.5 h-3.5" aria-hidden="true" />
                                ) : (
                                  <Coins className="w-3.5 h-3.5" aria-hidden="true" />
                                )}
                                <span>{matchedPurchase.packageName}</span>
                              </span>
                              <span
                                className={`px-2 py-0.5 rounded-md text-[10px] font-bold border ${
                                  matchedPurchase.status === 'aprobado'
                                    ? 'bg-[#15291E] border-emerald-500/45 text-[#6EE7B7]'
                                    : matchedPurchase.status === 'cancelado'
                                    ? 'bg-[#2B1618] border-[#7F2932] text-[#FCA5A5]'
                                    : 'bg-[#2B2212] border-amber-500/45 text-[#FDE68A]'
                                }`}
                              >
                                {matchedPurchase.status === 'aprobado'
                                  ? 'Aprobado'
                                  : matchedPurchase.status === 'cancelado'
                                  ? 'Cancelado'
                                  : 'Pendiente'}
                              </span>
                            </div>

                            <p className="text-[11px] text-[#9CA3AF]">
                              Jugador:{' '}
                              <strong className="text-[#E5E7EB]">
                                {matchedPurchase.gamerTag}
                              </strong>{' '}
                              · ID: {matchedPurchase.gameId || 'Sin ID'} ·{' '}
                              {matchedPurchase.requestType === 'vip'
                                ? 'VIP 30 días'
                                : `+${matchedPurchase.coinsAmount.toLocaleString(
                                    'es-ES'
                                  )} LC`}{' '}
                              (${matchedPurchase.usdAmount.toFixed(2)} USD)
                            </p>

                            <div className="flex flex-wrap items-center gap-1.5">
                              <button
                                type="button"
                                disabled={
                                  Boolean(purchaseActionBusyId) ||
                                  matchedPurchase.status === 'aprobado'
                                }
                                onClick={() =>
                                  handlePurchaseDecision(
                                    matchedPurchase,
                                    'approve'
                                  )
                                }
                                className="min-h-[30px] px-2.5 py-1 rounded-lg bg-[#22C55E] hover:bg-[#16A34A] disabled:opacity-45 text-[#05120A] text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer transition-colors"
                              >
                                <Check className="w-3 h-3" aria-hidden="true" />
                                <span>
                                  {purchaseActionBusyId ===
                                  `${matchedPurchase.id}-approve`
                                    ? 'Aprobando...'
                                    : 'Aprobar'}
                                </span>
                              </button>

                              <button
                                type="button"
                                disabled={
                                  Boolean(purchaseActionBusyId) ||
                                  matchedPurchase.status === 'aprobado'
                                }
                                onClick={() =>
                                  handlePurchaseDecision(
                                    matchedPurchase,
                                    'pending'
                                  )
                                }
                                className="min-h-[30px] px-2.5 py-1 rounded-lg bg-[#2B2212] hover:bg-[#3A2D16] disabled:opacity-45 border border-[#FACC15]/45 text-[#FDE68A] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors"
                              >
                                <Clock className="w-3 h-3" aria-hidden="true" />
                                <span>Pendiente</span>
                              </button>

                              <button
                                type="button"
                                disabled={
                                  Boolean(purchaseActionBusyId) ||
                                  matchedPurchase.status === 'aprobado'
                                }
                                onClick={() =>
                                  handlePurchaseDecision(
                                    matchedPurchase,
                                    'cancel'
                                  )
                                }
                                className="min-h-[30px] px-2.5 py-1 rounded-lg bg-[#2C1618] hover:bg-[#3D1D20] disabled:opacity-45 border border-[#EF4444]/45 text-[#FCA5A5] text-[11px] font-semibold inline-flex items-center gap-1 cursor-pointer transition-colors"
                              >
                                <XCircle className="w-3 h-3" aria-hidden="true" />
                                <span>Cancelar</span>
                              </button>
                            </div>

                            {purchaseFeedback && (
                              <p
                                role="status"
                                className={`text-[11px] px-2 py-1 rounded-lg ${
                                  purchaseFeedback.ok
                                    ? 'bg-[#15291E] text-[#6EE7B7]'
                                    : 'bg-[#2B1618] text-[#FCA5A5]'
                                }`}
                              >
                                {purchaseFeedback.message}
                              </p>
                            )}
                          </div>
                        )}
                        {msg.voiceNote && (
                          <div
                            className={
                              cleanText || msg.imageUrl ? 'mt-2' : ''
                            }
                          >
                            <VoiceNotePlayer
                              voiceNote={msg.voiceNote}
                              variant={isMine ? 'gold' : 'dark'}
                            />
                          </div>
                        )}
                        <div
                          className={`mt-1.5 flex items-center justify-between gap-2 text-[10px] font-mono-tabular ${
                            isMine ? 'text-[#0B0D10]/75' : 'text-[#6B7280]'
                          }`}
                        >
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleShareMessage(msg);
                              }}
                              aria-label="Compartir mensaje"
                              title="Compartir mensaje"
                              className={`min-h-[24px] px-1.5 rounded-md inline-flex items-center gap-1 transition-colors cursor-pointer ${
                                isMine
                                  ? 'hover:bg-[#0B0D10]/15 text-[#0B0D10]/85'
                                  : 'hover:bg-[#232A36] text-[#9CA3AF] hover:text-[#F1F3F5]'
                              }`}
                            >
                              {copiedShareMsgId === msg.id ? (
                                <>
                                  <Check className="w-3 h-3" aria-hidden="true" />
                                  <span className="font-sans text-[10px] font-semibold">
                                    Copiado
                                  </span>
                                </>
                              ) : (
                                <Share2 className="w-3 h-3" aria-hidden="true" />
                              )}
                            </button>

                            {(isMine || currentIsFounder) &&
                              onDeleteMessage &&
                              !msg.isOptimistic &&
                              !msg.id.startsWith('pm-opt-') && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setConfirmDeleteMsgId((prev) =>
                                      prev === msg.id ? null : msg.id
                                    );
                                  }}
                                  aria-label="Eliminar mensaje"
                                  title="Eliminar mensaje"
                                  className={`min-h-[24px] px-1.5 rounded-md inline-flex items-center transition-colors cursor-pointer ${
                                    isMine
                                      ? 'hover:bg-[#0B0D10]/15 text-[#0B0D10]/85 hover:text-[#7F1D1D]'
                                      : 'hover:bg-[#2A181C] text-[#9CA3AF] hover:text-[#FCA5A5]'
                                  }`}
                                >
                                  <Trash2 className="w-3 h-3" aria-hidden="true" />
                                </button>
                              )}
                          </div>

                          <div className="flex items-center gap-1">
                            <span>{msg.timestampLabel}</span>
                            {isMine &&
                              (msg.isOptimistic ||
                              msg.id.startsWith('pm-opt-') ? (
                                <Clock
                                  className="w-3 h-3 opacity-70"
                                  aria-label="Enviando mensaje"
                                />
                              ) : msg.readAt ? (
                                <span
                                  className="inline-flex items-center text-[#0369A1]"
                                  title="Visto"
                                  aria-label="Visto"
                                >
                                  <CheckCheck className="w-3.5 h-3.5 stroke-[2.5]" />
                                </span>
                              ) : (
                                <span
                                  className="inline-flex items-center text-[#0B0D10]/75"
                                  title="Enviado"
                                  aria-label="Enviado"
                                >
                                  <Check className="w-3 h-3 stroke-[2.25]" />
                                </span>
                              ))}
                          </div>
                        </div>
                      </div>
                      {confirmDeleteMsgId === msg.id && (
                        <div
                          onClick={(e) => e.stopPropagation()}
                          className={`mt-1 flex flex-wrap items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#1E1316] border border-[#5B2228] text-[11px] text-[#FECACA] ${
                            isMine ? 'self-end' : 'self-start'
                          }`}
                        >
                          <span>¿Eliminar este mensaje?</span>
                          <button
                            type="button"
                            disabled={deletingMsgId === msg.id}
                            onClick={() => handleConfirmDelete(msg)}
                            className="px-2 py-0.5 rounded bg-[#DC2626] hover:bg-[#B91C1C] disabled:opacity-50 text-white font-semibold cursor-pointer"
                          >
                            {deletingMsgId === msg.id ? 'Eliminando...' : 'Eliminar'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteMsgId(null)}
                            className="px-2 py-0.5 rounded bg-[#232934] text-[#D1D5DB] cursor-pointer"
                          >
                            Cancelar
                          </button>
                        </div>
                      )}
                      {isPickerOpen && onToggleMessageReaction && (
                        <ChatReactionPicker
                          summary={msgReactions}
                          alignRight={isMine}
                          onSelect={(reaction) => {
                            onToggleMessageReaction(msg, reaction);
                            setOpenReactionMsgId(null);
                          }}
                        />
                      )}
                      {onToggleMessageReaction && (
                        <ChatReactionCounters
                          summary={msgReactions}
                          alignRight={isMine}
                          onToggle={(reaction) =>
                            onToggleMessageReaction(msg, reaction)
                          }
                        />
                      )}
                    </div>
                    {!isMine && onToggleMessageReaction && (
                      <div className="self-center">
                        <ChatReactionTriggerButton
                          isOpen={isPickerOpen}
                          onToggleOpen={() =>
                            setOpenReactionMsgId((prev) =>
                              prev === msg.id ? null : msg.id
                            )
                          }
                        />
                      </div>
                    )}
                    {isMine && (
                      <button
                        type="button"
                        onClick={() =>
                          openPhotoViewer({
                            imageUrl: currentUser.avatarUrl,
                            gamerTag: currentUser.gamerTag,
                            role: currentUser.role,
                            isVip: currentIsVip,
                            isFounder: currentIsFounder,
                            isVerifiedCreator: Boolean(currentUser.isVerifiedCreator),
                            gender: currentUser.gender,
                          })
                        }
                        aria-label={`Ver foto de ${currentUser.gamerTag}`}
                        className="shrink-0 rounded-lg cursor-zoom-in"
                      >
                        <OperatorAvatar
                          src={currentUser.avatarUrl}
                          alt={currentUser.gamerTag}
                          isVip={currentIsVip}
                          vipExpiresAt={currentUser.vipExpiresAt}
                          gender={currentUser.gender}
                          isFounder={currentIsFounder}
                          founderFrameStyle={currentUser.founderFrameStyle}
                          size="xs"
                        />
                      </button>
                    )}
                  </div>
                );
              })
            )}
            <div ref={bottomRef} />
          </div>

          {/* Respuestas rápidas tácticas en una sola fila compacta deslizable */}
          <div className="px-2.5 sm:px-4 pt-1.5 pb-1 bg-[#131822] border-t border-[#253247] flex flex-nowrap items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0">
            {QUICK_REPLIES.map((reply) => (
              <button
                key={reply}
                type="button"
                onClick={() => onSendMessage(reply)}
                className="min-h-[28px] px-2.5 py-0.5 hud-bevel-sm bg-[#0A0D12] hover:bg-[#1B2434] border border-[#253247] hover:border-[#F5C451]/45 text-[11px] font-medium text-[#D1D5DB] hover:text-[#F5C451] whitespace-nowrap shrink-0 cursor-pointer transition-colors"
              >
                {reply}
              </button>
            ))}
          </div>

          {/* Input de envío, adjuntar foto, emojis y chat de voz en una sola línea */}
          <div className="px-2.5 sm:px-4 pt-1.5 pb-2.5 sm:pb-3 bg-[#131822] min-w-0 w-full shrink-0">
            <VoiceChatBar
              draft={draft}
              onDraftChange={setDraft}
              onSubmitText={handleSubmit}
              onSendVoiceNote={(voiceNote) => onSendMessage('', voiceNote)}
              onSendImageMessage={(imageUrl, caption) =>
                onSendMessage(caption, undefined, imageUrl)
              }
              placeholder="Mensaje privado..."
              submitAriaLabel="Enviar mensaje privado"
              compact
            />
          </div>
        </div>
      </div>

      <ChatImageLightbox
        imageUrl={expandedImageUrl}
        onClose={() => setExpandedImageUrl(null)}
      />

      {reportModalOpen && !targetIsFounder && (
        <ReportUserModal
          open
          reporterId={currentUser.id}
          context="private_chat"
          targetPlayer={{
            id: targetPlayer.id,
            gamerTag: targetPlayer.gamerTag,
            avatarUrl: targetPlayer.avatarUrl,
            isVip: targetIsVip,
            vipExpiresAt: targetPlayer.vipExpiresAt,
            gender: targetPlayer.gender,
          }}
          onClose={() => setReportModalOpen(false)}
        />
      )}
    </>
  );
};
