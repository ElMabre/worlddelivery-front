import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from '../environments/environment';
import {
  ClusterSummary,
  ConsumerGroupInfo,
  CreateTopicRequest,
  PublishMessageRequest,
  PublishReceipt,
  StreamingResumen,
  TopicSummary,
  UpdateTopicConfigRequest
} from './models';

@Injectable({ providedIn: 'root' })
export class KafkaAdminService {
  private http = inject(HttpClient);
  private url = environment.kafkaAdminUrl;

  cluster() {
    return this.http.get<ClusterSummary>(`${this.url}/cluster`);
  }

  listTopics() {
    return this.http.get<TopicSummary[]>(`${this.url}/topics`);
  }

  getTopic(name: string) {
    return this.http.get<TopicSummary>(`${this.url}/topics/${encodeURIComponent(name)}`);
  }

  createTopic(request: CreateTopicRequest) {
    return this.http.post<TopicSummary>(`${this.url}/topics`, request);
  }

  updateTopicConfig(name: string, request: UpdateTopicConfigRequest) {
    return this.http.patch<TopicSummary>(`${this.url}/topics/${encodeURIComponent(name)}/config`, request);
  }

  deleteTopic(name: string) {
    return this.http.delete<void>(`${this.url}/topics/${encodeURIComponent(name)}`);
  }

  listConsumerGroups() {
    return this.http.get<ConsumerGroupInfo[]>(`${this.url}/consumer-groups`);
  }

  getConsumerGroup(groupId: string) {
    return this.http.get<ConsumerGroupInfo>(`${this.url}/consumer-groups/${encodeURIComponent(groupId)}`);
  }

  publishMessage(topic: string, request: PublishMessageRequest) {
    return this.http.post<PublishReceipt>(`${this.url}/topics/${encodeURIComponent(topic)}/messages`, request);
  }

  streamingResumen() {
    return this.http.get<StreamingResumen>(`${this.url}/streaming/resumen`);
  }
}
