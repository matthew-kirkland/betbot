import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Client } from 'pg';
import { Subject } from 'rxjs';

@Injectable()
export class ArbListenerService implements OnModuleInit, OnModuleDestroy {
  private readonly log = new Logger(ArbListenerService.name);
  private readonly ids = new Subject<string>();
  private readonly reconnects = new Subject<void>();

  readonly arbIds$ = this.ids.asObservable();
  readonly reconnected$ = this.reconnects.asObservable();

  private client?: Client;
  private retryTimer?: NodeJS.Timeout;
  private stopping = false;
  private connectedBefore = false;

  constructor(private readonly config: ConfigService) {}

  async onModuleInit() {
    await this.connect();
  }

  async onModuleDestroy() {
    this.stopping = true;
    if (this.retryTimer) clearTimeout(this.retryTimer);
    await this.client?.end();
  }

  private async connect() {
    if (this.stopping) return;
    const client = new Client({ connectionString: this.config.getOrThrow('DATABASE_URL') });

    client.on('notification', (msg) => {
      if (msg.payload) this.ids.next(msg.payload);
    });
    client.on('error', (err) => this.log.warn(`listen connection error: ${err.message}`));
    client.on('end', () => this.scheduleReconnect());

    try {
      await client.connect();
      await client.query('LISTEN arb_found');
      this.client = client;
      this.log.log('listening on arb_found');
      if (this.connectedBefore) this.reconnects.next();
      this.connectedBefore = true;
    } catch (err) {
      this.log.warn(`could not start listener: ${(err as Error).message}`);
      await client.end().catch(() => undefined);
      this.scheduleReconnect();
    }
  }

  private scheduleReconnect() {
    if (this.stopping || this.retryTimer) return;
    this.retryTimer = setTimeout(() => {
      this.retryTimer = undefined;
      void this.connect();
    }, 5000);
  }
}
