import { TestBed } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { NgForm } from '@angular/forms';
import { of, throwError } from 'rxjs';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { KafkaAdmin } from './kafka-admin';
import { KafkaAdminService } from './kafka-admin.service';
import { TopicSummary } from './models';

const topicoBase: TopicSummary = {
  name: 'wd.pedidos.eventos',
  partitions: 3,
  replicationFactor: 3,
  configs: { 'retention.ms': '604800000', 'cleanup.policy': 'delete', 'min.insync.replicas': '2' },
  partitionDetails: [{ partition: 0, leader: 1, replicas: [1, 2, 3], isr: [1, 2, 3] }]
};

describe('Administración Kafka', () => {
  afterEach(() => vi.restoreAllMocks());

  it('carga clúster, tópicos, consumer groups y resumen de streaming', async () => {
    const api = {
      cluster: vi.fn().mockReturnValue(of({ clusterId: 'wd-cluster', controllerId: 1, brokers: [{ id: 1, host: 'kafka-1', port: 29092 }] })),
      listTopics: vi.fn().mockReturnValue(of([topicoBase])),
      listConsumerGroups: vi.fn().mockReturnValue(of([{ groupId: 'cg-analitica-pedidos', state: 'STABLE', coordinatorId: 1, memberCount: 3, totalLag: 0, partitions: [] }])),
      streamingResumen: vi.fn().mockReturnValue(of({ analitica: { totalEventosProcesados: 4, porTipoEvento: { CREADO: 4 }, porEstadoPedido: { PENDIENTE: 4 }, ultimoEventoEn: null, eventosRecientes: [] }, alertas: { totalAlertas: 4, porSeveridad: { INFO: 4 }, recientes: [] } }))
    };
    TestBed.configureTestingModule({ imports: [KafkaAdmin], providers: [{ provide: KafkaAdminService, useValue: api }] });
    const fixture = TestBed.createComponent(KafkaAdmin);
    await fixture.whenStable();

    expect(fixture.componentInstance.cluster()?.clusterId).toBe('wd-cluster');
    expect(fixture.componentInstance.topics()).toHaveLength(1);
    expect(fixture.componentInstance.consumerGroups()[0].groupId).toBe('cg-analitica-pedidos');
    expect(fixture.componentInstance.streaming()?.analitica?.totalEventosProcesados).toBe(4);
  });

  it('crea y actualiza configuración de tópicos', async () => {
    const nuevo: TopicSummary = { ...topicoBase, name: 'wd.demo.test' };
    const api = {
      cluster: vi.fn().mockReturnValue(of({ clusterId: 'wd', controllerId: 1, brokers: [] })),
      listTopics: vi.fn().mockReturnValue(of([topicoBase])),
      listConsumerGroups: vi.fn().mockReturnValue(of([])),
      streamingResumen: vi.fn().mockReturnValue(of({})),
      createTopic: vi.fn().mockReturnValue(of(nuevo)),
      updateTopicConfig: vi.fn().mockReturnValue(of({ ...nuevo, configs: { ...nuevo.configs, 'cleanup.policy': 'compact' } }))
    };
    TestBed.configureTestingModule({ imports: [KafkaAdmin], providers: [{ provide: KafkaAdminService, useValue: api }] });
    const fixture = TestBed.createComponent(KafkaAdmin);
    await fixture.whenStable();

    fixture.componentInstance.nuevoTopico.name = 'wd.demo.test';
    await fixture.componentInstance.crearTopico({ invalid: false } as NgForm);
    expect(api.createTopic).toHaveBeenCalled();
    expect(fixture.componentInstance.topics().some(t => t.name === 'wd.demo.test')).toBe(true);

    fixture.componentInstance.editarTarget = 'wd.demo.test';
    fixture.componentInstance.editarConfig.cleanupPolicy = 'compact';
    await fixture.componentInstance.actualizarConfig({ invalid: false } as NgForm);
    expect(api.updateTopicConfig).toHaveBeenCalledWith('wd.demo.test', expect.objectContaining({ cleanupPolicy: 'compact' }));
  });

  it('respeta confirmación al eliminar tópico y muestra error ante fallo 503', async () => {
    const api = {
      cluster: vi.fn().mockReturnValue(of({ clusterId: 'wd', controllerId: 1, brokers: [] })),
      listTopics: vi.fn().mockReturnValue(of([topicoBase])),
      listConsumerGroups: vi.fn().mockReturnValue(of([])),
      streamingResumen: vi.fn().mockReturnValue(of({})),
      deleteTopic: vi.fn().mockReturnValue(throwError(() => new HttpErrorResponse({ status: 503 })))
    };
    TestBed.configureTestingModule({ imports: [KafkaAdmin], providers: [{ provide: KafkaAdminService, useValue: api }] });
    const fixture = TestBed.createComponent(KafkaAdmin);
    await fixture.whenStable();

    vi.spyOn(window, 'confirm').mockReturnValue(false);
    await fixture.componentInstance.eliminarTopico('wd.pedidos.eventos');
    expect(api.deleteTopic).not.toHaveBeenCalled();

    vi.spyOn(window, 'confirm').mockReturnValue(true);
    await fixture.componentInstance.eliminarTopico('wd.pedidos.eventos');
    expect(api.deleteTopic).toHaveBeenCalledWith('wd.pedidos.eventos');
    expect(fixture.componentInstance.error()).not.toBe('');
    expect(fixture.componentInstance.success()).toBe('');
  });
});
