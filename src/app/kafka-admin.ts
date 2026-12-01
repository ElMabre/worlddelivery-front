import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule, NgForm } from '@angular/forms';
import { KeyValuePipe } from '@angular/common';
import { firstValueFrom } from 'rxjs';
import { KafkaAdminService } from './kafka-admin.service';
import {
  ClusterSummary,
  ConsumerGroupInfo,
  CreateTopicRequest,
  KafkaCleanupPolicy,
  PublishReceipt,
  StreamingResumen,
  TopicSummary,
  UpdateTopicConfigRequest
} from './models';
import { apiError } from './api-error';

const TOPICOS_PROTEGIDOS = new Set(['wd.pedidos.eventos', 'wd.pedidos.alertas', 'wd.pedidos.eventos.dlt']);

@Component({
  selector: 'app-kafka-admin',
  imports: [FormsModule, KeyValuePipe],
  templateUrl: './kafka-admin.html'
})
export class KafkaAdmin implements OnInit {
  private api = inject(KafkaAdminService);

  readonly busy = signal(false);
  readonly error = signal('');
  readonly success = signal('');
  readonly cluster = signal<ClusterSummary | null>(null);
  readonly topics = signal<TopicSummary[]>([]);
  readonly consumerGroups = signal<ConsumerGroupInfo[]>([]);
  readonly streaming = signal<StreamingResumen | null>(null);
  readonly receipt = signal<PublishReceipt | null>(null);

  readonly topicPattern = '(?!__)[A-Za-z0-9][A-Za-z0-9._-]{0,127}';

  nuevoTopico: CreateTopicRequest = {
    name: '',
    partitions: 3,
    replicationFactor: 3,
    retentionMs: 604800000,
    cleanupPolicy: 'delete',
    minInsyncReplicas: 2
  };

  editarTarget = '';
  editarConfig: {
    retentionMs: number | null;
    cleanupPolicy: KafkaCleanupPolicy;
    minInsyncReplicas: number | null;
    newPartitions: number | null;
  } = {
    retentionMs: 604800000,
    cleanupPolicy: 'delete',
    minInsyncReplicas: 2,
    newPartitions: null
  };

  publicarTopic = 'wd.pedidos.eventos';
  publicarKey = '101';
  publicarPayload = '';

  ngOnInit() {
    void this.cargarPanel();
  }

  esTopicoSistema(name: string): boolean {
    return TOPICOS_PROTEGIDOS.has(name);
  }

  formatearRetencion(ms?: string): string {
    if (!ms) return '—';
    const valor = Number(ms);
    if (!Number.isFinite(valor) || valor <= 0) return ms;
    const horas = Math.round(valor / 3600000);
    if (horas >= 24 && horas % 24 === 0) {
      return `${horas / 24}d (${ms} ms)`;
    }
    return `${horas}h (${ms} ms)`;
  }

  async cargarPanel() {
    await this.run(async () => {
      const [cluster, topics, groups, resumen] = await Promise.all([
        firstValueFrom(this.api.cluster()),
        firstValueFrom(this.api.listTopics()),
        firstValueFrom(this.api.listConsumerGroups()),
        firstValueFrom(this.api.streamingResumen()).catch(() => null)
      ]);
      this.cluster.set(cluster);
      this.topics.set(topics);
      this.consumerGroups.set(groups);
      if (resumen) this.streaming.set(resumen);
      if (!this.editarTarget && topics.length > 0) {
        this.seleccionarParaEditar(topics[0]);
      }
    }, () => 'Estado del clúster Kafka, tópicos, consumer groups y streaming actualizado.');
  }

  seleccionarParaEditar(topic: TopicSummary) {
    this.editarTarget = topic.name;
    const ret = Number(topic.configs['retention.ms'] ?? 604800000);
    const cleanup = (topic.configs['cleanup.policy'] as KafkaCleanupPolicy) || 'delete';
    const minIsr = Number(topic.configs['min.insync.replicas'] ?? 2);
    this.editarConfig = {
      retentionMs: Number.isFinite(ret) ? ret : 604800000,
      cleanupPolicy: cleanup === 'compact' || cleanup === 'compact,delete' ? cleanup : 'delete',
      minInsyncReplicas: Number.isFinite(minIsr) ? minIsr : 2,
      newPartitions: null
    };
  }

  async crearTopico(form: NgForm) {
    if (!this.valid(form)) return;
    const req: CreateTopicRequest = {
      name: this.nuevoTopico.name.trim(),
      partitions: Number(this.nuevoTopico.partitions),
      replicationFactor: Number(this.nuevoTopico.replicationFactor),
      retentionMs: Number(this.nuevoTopico.retentionMs),
      cleanupPolicy: this.nuevoTopico.cleanupPolicy,
      minInsyncReplicas: Number(this.nuevoTopico.minInsyncReplicas)
    };
    await this.run(async () => {
      const created = await firstValueFrom(this.api.createTopic(req));
      this.topics.update(list => [...list.filter(t => t.name !== created.name), created].sort((a, b) => a.name.localeCompare(b.name)));
      this.nuevoTopico.name = '';
    }, () => `Tópico ${req.name} creado (${req.partitions} particiones, ${req.replicationFactor} réplicas).`);
  }

  async actualizarConfig(form: NgForm) {
    if (!this.valid(form) || !this.editarTarget) return;
    const payload: UpdateTopicConfigRequest = {};
    if (this.editarConfig.retentionMs) payload.retentionMs = Number(this.editarConfig.retentionMs);
    if (this.editarConfig.cleanupPolicy) payload.cleanupPolicy = this.editarConfig.cleanupPolicy;
    if (this.editarConfig.minInsyncReplicas) payload.minInsyncReplicas = Number(this.editarConfig.minInsyncReplicas);
    if (this.editarConfig.newPartitions) payload.newPartitions = Number(this.editarConfig.newPartitions);
    const target = this.editarTarget;
    await this.run(async () => {
      const updated = await firstValueFrom(this.api.updateTopicConfig(target, payload));
      this.topics.update(list => list.map(t => (t.name === updated.name ? updated : t)));
      this.editarConfig.newPartitions = null;
    }, () => `Configuración del tópico ${target} actualizada.`);
  }

  async eliminarTopico(name: string) {
    if (!window.confirm(`¿Eliminar el tópico ${name} y todos sus mensajes en el clúster Kafka?`)) return;
    await this.run(async () => {
      await firstValueFrom(this.api.deleteTopic(name));
      this.topics.update(list => list.filter(t => t.name !== name));
      if (this.editarTarget === name) this.editarTarget = '';
    }, () => `Tópico ${name} eliminado.`);
  }

  cargarEventoDemo(atrasado = false) {
    const id = Math.floor(100 + Math.random() * 800);
    const fecha = atrasado ? '2026-11-01' : '2026-12-20';
    this.publicarTopic = 'wd.pedidos.eventos';
    this.publicarKey = String(id);
    this.publicarPayload = JSON.stringify({
      eventId: crypto.randomUUID ? crypto.randomUUID() : `evt-${Date.now()}`,
      tipoEvento: atrasado ? 'ESTADO_ACTUALIZADO' : 'CREADO',
      ocurridoEn: new Date().toISOString(),
      origen: 'ms-kafka-admin-demo',
      pedidoId: id,
      producto: atrasado ? 'Paquete Express Prioritario' : 'Monitor Ultrawide Demo Kafka',
      cliente: 'Cliente Streaming',
      direccion: 'Av. Apoquindo 4500, Las Condes',
      fechaEntrega: fecha,
      estado: atrasado ? 'EN TRANSITO' : 'PENDIENTE'
    }, null, 2);
  }

  async publicarEvento(form: NgForm) {
    if (!this.valid(form)) return;
    this.receipt.set(null);
    let receiptInfo: PublishReceipt | null = null;
    await this.run(async () => {
      receiptInfo = await firstValueFrom(this.api.publishMessage(this.publicarTopic, {
        key: this.publicarKey.trim(),
        payload: this.publicarPayload.trim()
      }));
      this.receipt.set(receiptInfo);
      const resumen = await firstValueFrom(this.api.streamingResumen()).catch(() => null);
      if (resumen) this.streaming.set(resumen);
    }, () => receiptInfo
      ? `Evento publicado en ${receiptInfo.topic} [partición ${receiptInfo.partition}, offset ${receiptInfo.offset}].`
      : 'Evento publicado.');
  }

  private valid(form: NgForm): boolean {
    if (form.invalid) {
      form.control?.markAllAsTouched();
      this.error.set('Revisa los nombres, rangos y campos requeridos antes de enviar.');
      return false;
    }
    return true;
  }

  private async run(action: () => Promise<void>, message: () => string = () => 'Operación completada.') {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    this.success.set('');
    try {
      await action();
      this.success.set(message());
    } catch (e) {
      this.error.set(apiError(e));
    } finally {
      this.busy.set(false);
    }
  }
}
