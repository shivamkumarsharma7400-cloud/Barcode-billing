import { StorageRepository } from './StorageRepository';
import { WebStorageRepository } from './WebStorage';

export const storageRepository: StorageRepository = new WebStorageRepository();

export * from './StorageRepository';
