import { SqliteStorageRepository } from './SqliteStorage';
import { StorageRepository } from './StorageRepository';

export const storageRepository: StorageRepository = new SqliteStorageRepository();

export * from './StorageRepository';
