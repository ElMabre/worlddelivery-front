export const ESTADOS = ['PENDIENTE','EN PREPARACION','EN TRANSITO','EN REPARTO','ENTREGADO'] as const;
export type EstadoPedido = typeof ESTADOS[number];
export interface CrearPedido { producto: string; cliente: string; direccion: string; fechaEntrega: string; estado: EstadoPedido; }
export interface Pedido extends CrearPedido { id: number; }
export type ExchangeType = 'DIRECT' | 'TOPIC' | 'FANOUT';
export interface ExchangeRequest { name: string; type: ExchangeType; }
export interface BindingRequest { queue: string; exchange: string; routingKey: string; }
export interface QueueStatus { name: string; messagesReady: number; consumers: number; }
export interface PurgeStatus { name: string; messagesPurged: number; }
export interface TopologyQueueItem {
  name: string;
  dominio: string;
  tipo: 'Principal' | 'DLQ' | 'Administrativa';
  exchange: string;
  routingKey: string;
  messagesReady: number | null;
  consumers: number | null;
  custom?: boolean;
}
export type KafkaCleanupPolicy = 'delete' | 'compact' | 'compact,delete';
export interface BrokerNode { id: number; host: string; port: number; }
export interface ClusterSummary { clusterId: string; controllerId: number; brokers: BrokerNode[]; }
export interface PartitionDetail { partition: number; leader: number; replicas: number[]; isr: number[]; }
export interface TopicSummary {
  name: string;
  partitions: number;
  replicationFactor: number;
  configs: Record<string, string>;
  partitionDetails: PartitionDetail[];
}
export interface CreateTopicRequest {
  name: string;
  partitions: number;
  replicationFactor: number;
  retentionMs: number;
  cleanupPolicy: KafkaCleanupPolicy;
  minInsyncReplicas: number;
}
export interface UpdateTopicConfigRequest {
  retentionMs?: number | null;
  cleanupPolicy?: KafkaCleanupPolicy | null;
  minInsyncReplicas?: number | null;
  newPartitions?: number | null;
}
export interface PartitionLag {
  topic: string;
  partition: number;
  currentOffset: number;
  endOffset: number;
  lag: number;
  memberId: string;
  host: string;
}
export interface ConsumerGroupInfo {
  groupId: string;
  state: string;
  coordinatorId: number;
  memberCount: number;
  totalLag: number;
  partitions: PartitionLag[];
}
export interface PublishMessageRequest { key: string; payload: string; }
export interface PublishReceipt { topic: string; partition: number; offset: number; key: string; }
export interface EventoRecienteStream {
  eventId: string;
  tipoEvento: string;
  pedidoId: number;
  producto: string;
  cliente: string;
  estado: string;
  partition: number;
  offset: number;
  procesadoEn: string;
}
export interface AlertaRegistradaStream {
  alertaId: string;
  eventIdOrigen: string;
  pedidoId: number;
  severidad: string;
  tipoAlerta: string;
  mensaje: string;
  estadoPedido: string;
  partition: number;
  offset: number;
  generadaEn: string;
  registradaEn: string;
}
export interface StreamingResumen {
  analitica?: {
    totalEventosProcesados: number;
    porTipoEvento: Record<string, number>;
    porEstadoPedido: Record<string, number>;
    ultimoEventoEn: string | null;
    eventosRecientes: EventoRecienteStream[];
  };
  alertas?: {
    totalAlertas: number;
    porSeveridad: Record<string, number>;
    recientes: AlertaRegistradaStream[];
  };
}
