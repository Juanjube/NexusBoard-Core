import { KanbanTask, TeamMember } from '../types';

export type TaskWSConnectionState = 'CONNECTING' | 'OPEN' | 'RECONNECTING' | 'CLOSED';

export type TaskWSEventType =
  | 'TASK_MOVED'
  | 'TASK_ASSIGNEE_CHANGED'
  | 'TASK_UPDATED'
  | 'TASK_CREATED'
  | 'SYNC_SNAPSHOT'
  | 'PEER_PRESENCE';

export interface TaskWSEvent {
  eventId: string;
  clientId: string;
  type: TaskWSEventType;
  actorName: string;
  actorAvatarLetter: string;
  actorAvatarColor: string;
  timestamp: number;
  isSimulatedRemote?: boolean;
  payload: {
    taskId?: string;
    taskCode?: string;
    taskTitle?: string;
    fromColumn?: KanbanTask['column'];
    toColumn?: KanbanTask['column'];
    assignee?: KanbanTask['assignee'];
    task?: KanbanTask;
    tasks?: KanbanTask[];
    peerAction?: 'join' | 'ping' | 'leave';
  };
}

export interface ConnectedPeer {
  clientId: string;
  name: string;
  lastSeen: number;
}

const CHANNEL_NAME = 'nexusboard_tasks_ws_v1';
const STORAGE_EVENT_KEY = 'nexusboard_ws_last_event_v1';
const STORAGE_SNAPSHOT_KEY = 'nexusboard_ws_tasks_snapshot_v1';

class TaskWebSocketService {
  private channel: BroadcastChannel | null = null;
  private clientId: string;
  private status: TaskWSConnectionState = 'CLOSED';
  private listeners: Set<(event: TaskWSEvent) => void> = new Set();
  private statusListeners: Set<(status: TaskWSConnectionState, peersCount: number) => void> = new Set();
  private processedEventIds: Set<string> = new Set();
  private peers: Map<string, ConnectedPeer> = new Map();
  private heartbeatInterval: number | null = null;
  private currentActorName = 'Juan Martínez';

  constructor() {
    this.clientId = `client-${Math.random().toString(36).slice(2, 10)}-${Date.now()}`;
  }

  public getClientId(): string {
    return this.clientId;
  }

  public getStatus(): TaskWSConnectionState {
    return this.status;
  }

  public getConnectedPeersCount(): number {
    const now = Date.now();
    for (const [id, peer] of this.peers.entries()) {
      if (now - peer.lastSeen > 15000) {
        this.peers.delete(id);
      }
    }
    // At least 1 (current client) + any active remote tabs + baseline team presence
    return Math.max(1, this.peers.size + 1);
  }

  public connect(actorName: string): void {
    this.currentActorName = actorName;
    if (this.status === 'OPEN') return;

    this.setStatus('CONNECTING');

    if (typeof window !== 'undefined') {
      if ('BroadcastChannel' in window) {
        this.channel = new BroadcastChannel(CHANNEL_NAME);
        this.channel.onmessage = (msgEvent: MessageEvent<TaskWSEvent>) => {
          this.handleIncomingRawEvent(msgEvent.data);
        };
      }

      window.addEventListener('storage', this.handleStorageEvent);
      window.addEventListener('beforeunload', this.handleBeforeUnload);
    }

    // Simulate realistic WS handshake latency
    window.setTimeout(() => {
      this.setStatus('OPEN');
      this.broadcastPresence('join');
      if (this.heartbeatInterval === null && typeof window !== 'undefined') {
        this.heartbeatInterval = window.setInterval(() => {
          this.broadcastPresence('ping');
        }, 5000);
      }
    }, 120);
  }

  public disconnect(): void {
    if (this.status === 'CLOSED') return;
    this.broadcastPresence('leave');

    if (this.heartbeatInterval !== null && typeof window !== 'undefined') {
      window.clearInterval(this.heartbeatInterval);
      this.heartbeatInterval = null;
    }

    if (this.channel) {
      this.channel.close();
      this.channel = null;
    }

    if (typeof window !== 'undefined') {
      window.removeEventListener('storage', this.handleStorageEvent);
      window.removeEventListener('beforeunload', this.handleBeforeUnload);
    }

    this.setStatus('CLOSED');
  }

  public subscribe(listener: (event: TaskWSEvent) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  public subscribeStatus(listener: (status: TaskWSConnectionState, peersCount: number) => void): () => void {
    this.statusListeners.add(listener);
    listener(this.status, this.getConnectedPeersCount());
    return () => {
      this.statusListeners.delete(listener);
    };
  }

  public loadSharedSnapshot(): KanbanTask[] | null {
    if (typeof window === 'undefined') return null;
    try {
      const raw = window.localStorage.getItem(STORAGE_SNAPSHOT_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : null;
    } catch {
      return null;
    }
  }

  public saveSharedSnapshot(tasks: KanbanTask[]): void {
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(STORAGE_SNAPSHOT_KEY, JSON.stringify(tasks));
    } catch {
      // Ignore storage quota errors
    }
  }

  public emitTaskMoved(
    task: KanbanTask,
    fromColumn: KanbanTask['column'],
    toColumn: KanbanTask['column'],
    actor: { name: string; avatarLetter: string; avatarColor: string },
    isSimulatedRemote = false
  ): TaskWSEvent {
    return this.dispatchEvent({
      type: 'TASK_MOVED',
      actorName: actor.name,
      actorAvatarLetter: actor.avatarLetter,
      actorAvatarColor: actor.avatarColor,
      isSimulatedRemote,
      payload: {
        taskId: task.id,
        taskCode: task.code,
        taskTitle: task.title,
        fromColumn,
        toColumn,
      },
    });
  }

  public emitAssigneeChanged(
    task: KanbanTask,
    assignee: KanbanTask['assignee'],
    actor: { name: string; avatarLetter: string; avatarColor: string },
    isSimulatedRemote = false
  ): TaskWSEvent {
    return this.dispatchEvent({
      type: 'TASK_ASSIGNEE_CHANGED',
      actorName: actor.name,
      actorAvatarLetter: actor.avatarLetter,
      actorAvatarColor: actor.avatarColor,
      isSimulatedRemote,
      payload: {
        taskId: task.id,
        taskCode: task.code,
        taskTitle: task.title,
        assignee,
      },
    });
  }

  public emitTaskUpdated(
    task: KanbanTask,
    actor: { name: string; avatarLetter: string; avatarColor: string },
    isSimulatedRemote = false
  ): TaskWSEvent {
    return this.dispatchEvent({
      type: 'TASK_UPDATED',
      actorName: actor.name,
      actorAvatarLetter: actor.avatarLetter,
      actorAvatarColor: actor.avatarColor,
      isSimulatedRemote,
      payload: {
        taskId: task.id,
        taskCode: task.code,
        taskTitle: task.title,
        task,
      },
    });
  }

  public emitTaskCreated(
    task: KanbanTask,
    actor: { name: string; avatarLetter: string; avatarColor: string },
    isSimulatedRemote = false
  ): TaskWSEvent {
    return this.dispatchEvent({
      type: 'TASK_CREATED',
      actorName: actor.name,
      actorAvatarLetter: actor.avatarLetter,
      actorAvatarColor: actor.avatarColor,
      isSimulatedRemote,
      payload: {
        taskId: task.id,
        taskCode: task.code,
        taskTitle: task.title,
        task,
      },
    });
  }

  /**
   * Simulates a WebSocket event coming from another connected teammate
   * so real-time sync across all views can be verified in a single tab as well.
   */
  public simulateRemoteActivity(tasks: KanbanTask[], teamMembers: TeamMember[]): TaskWSEvent | null {
    if (tasks.length === 0) return null;

    const remoteMembers = teamMembers.filter((m) => !m.isCurrentUser);
    const actor = remoteMembers[Math.floor(Math.random() * remoteMembers.length)] || {
      name: 'María Gómez',
      avatarLetter: 'M',
      avatarColor: '#EC4899',
    };

    const candidateTasks = tasks.filter((t) => t.column !== 'done');
    const targetTask =
      candidateTasks.length > 0
        ? candidateTasks[Math.floor(Math.random() * candidateTasks.length)]
        : tasks[0];

    const doColumnMove = Math.random() > 0.4;

    if (doColumnMove) {
      const colOrder: KanbanTask['column'][] = ['todo', 'in_progress', 'review', 'done'];
      const currentIdx = colOrder.indexOf(targetTask.column);
      const nextCol = colOrder[(currentIdx + 1) % colOrder.length];
      return this.emitTaskMoved(
        targetTask,
        targetTask.column,
        nextCol,
        {
          name: actor.name,
          avatarLetter: actor.avatarLetter.slice(0, 1),
          avatarColor: actor.avatarColor,
        },
        true
      );
    } else {
      const possibleAssignees = teamMembers.filter((m) => m.name !== targetTask.assignee.name);
      const nextAssigneeMember =
        possibleAssignees[Math.floor(Math.random() * possibleAssignees.length)] || teamMembers[0];

      if (!nextAssigneeMember) return null;

      return this.emitAssigneeChanged(
        targetTask,
        {
          name: nextAssigneeMember.name,
          avatarLetter: nextAssigneeMember.avatarLetter.slice(0, 1),
          avatarColor: nextAssigneeMember.avatarColor,
        },
        {
          name: actor.name,
          avatarLetter: actor.avatarLetter.slice(0, 1),
          avatarColor: actor.avatarColor,
        },
        true
      );
    }
  }

  private dispatchEvent(
    partial: Omit<TaskWSEvent, 'eventId' | 'clientId' | 'timestamp'>
  ): TaskWSEvent {
    const event: TaskWSEvent = {
      ...partial,
      eventId: `ws-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      clientId: partial.isSimulatedRemote ? `remote-peer-${partial.actorName}` : this.clientId,
      timestamp: Date.now(),
    };

    if (partial.isSimulatedRemote) {
      // Deliver directly to local listeners as if arriving from socket server
      window.setTimeout(() => {
        this.handleIncomingRawEvent(event);
      }, 25);
    }

    // Broadcast to other connected tabs/windows
    if (this.channel) {
      try {
        this.channel.postMessage(event);
      } catch {
        // Ignore closed channel
      }
    }

    if (typeof window !== 'undefined') {
      try {
        window.localStorage.setItem(STORAGE_EVENT_KEY, JSON.stringify(event));
      } catch {
        // Ignore quota errors
      }
    }

    return event;
  }

  private broadcastPresence(peerAction: 'join' | 'ping' | 'leave'): void {
    const event: TaskWSEvent = {
      eventId: `ws-pres-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      clientId: this.clientId,
      type: 'PEER_PRESENCE',
      actorName: this.currentActorName,
      actorAvatarLetter: this.currentActorName.slice(0, 1).toUpperCase(),
      actorAvatarColor: '#3B82F6',
      timestamp: Date.now(),
      payload: { peerAction },
    };

    if (this.channel) {
      try {
        this.channel.postMessage(event);
      } catch {
        // ignore
      }
    }
  }

  private handleStorageEvent = (e: StorageEvent): void => {
    if (e.key === STORAGE_EVENT_KEY && e.newValue) {
      try {
        const parsed = JSON.parse(e.newValue) as TaskWSEvent;
        this.handleIncomingRawEvent(parsed);
      } catch {
        // Ignore malformed payloads
      }
    }
  };

  private handleBeforeUnload = (): void => {
    this.broadcastPresence('leave');
  };

  private handleIncomingRawEvent(event: TaskWSEvent): void {
    if (!event || !event.eventId) return;
    if (event.clientId === this.clientId) return;
    if (this.processedEventIds.has(event.eventId)) return;

    this.processedEventIds.add(event.eventId);
    if (this.processedEventIds.size > 200) {
      const oldest = this.processedEventIds.values().next().value;
      if (oldest) this.processedEventIds.delete(oldest);
    }

    if (event.type === 'PEER_PRESENCE') {
      if (event.payload.peerAction === 'leave') {
        this.peers.delete(event.clientId);
      } else {
        this.peers.set(event.clientId, {
          clientId: event.clientId,
          name: event.actorName,
          lastSeen: Date.now(),
        });
      }
      this.notifyStatusListeners();
      return;
    }

    this.listeners.forEach((listener) => listener(event));
  }

  private setStatus(status: TaskWSConnectionState): void {
    this.status = status;
    this.notifyStatusListeners();
  }

  private notifyStatusListeners(): void {
    const count = this.getConnectedPeersCount();
    this.statusListeners.forEach((listener) => listener(this.status, count));
  }
}

export const taskWebSocketService = new TaskWebSocketService();
