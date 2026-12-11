import { messageRequestsApi as messageRequestsDatasource } from '../datasources/message-requests-api';
import type { MessageRequestsRepository } from '../../domain/repositories/message-requests-repository';

export const messageRequestsRepository: MessageRequestsRepository = {
  getMessageRequests: () => messageRequestsDatasource.getMessageRequests(),
  createMessageRequest: (payload) => messageRequestsDatasource.createMessageRequest(payload),
  acceptMessageRequest: (id) => messageRequestsDatasource.acceptMessageRequest(id),
  ignoreMessageRequest: (id) => messageRequestsDatasource.ignoreMessageRequest(id),
  spamMessageRequest: (id) => messageRequestsDatasource.spamMessageRequest(id),
  deleteMessageRequest: (id) => messageRequestsDatasource.deleteMessageRequest(id),
};
