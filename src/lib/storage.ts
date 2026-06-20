import fs from "fs/promises";
import path from "path";
import { config } from "./config";

export interface StorageDriver {
  save(fileName: string, buffer: Buffer): Promise<string>;
  delete(storagePath: string): Promise<void>;
  getFilePath(storagePath: string): string;
  exists(storagePath: string): Promise<boolean>;
}

class LocalStorageDriver implements StorageDriver {
  private basePath: string;

  constructor() {
    this.basePath = path.resolve(config.storageLocalPath);
  }

  async save(fileName: string, buffer: Buffer): Promise<string> {
    await fs.mkdir(this.basePath, { recursive: true });
    const filePath = path.join(this.basePath, fileName);
    await fs.writeFile(filePath, buffer);
    return fileName;
  }

  async delete(storagePath: string): Promise<void> {
    const filePath = path.join(this.basePath, storagePath);
    try {
      await fs.unlink(filePath);
    } catch {
      // File might already be deleted
    }
  }

  getFilePath(storagePath: string): string {
    return path.join(this.basePath, storagePath);
  }

  async exists(storagePath: string): Promise<boolean> {
    try {
      await fs.access(path.join(this.basePath, storagePath));
      return true;
    } catch {
      return false;
    }
  }
}

// Factory pattern - easy to swap to S3/R2 later
export function getStorage(): StorageDriver {
  switch (config.storageDriver) {
    case "local":
    default:
      return new LocalStorageDriver();
  }
}

export const storage = getStorage();
