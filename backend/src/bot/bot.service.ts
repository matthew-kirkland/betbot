import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from "@nestjs/common";
import { Client, Events, GatewayIntentBits, Interaction, MessageFlags, REST, Routes, SlashCommandBuilder } from "discord.js";
import { buildArbEmbed } from "./arb-embed.js";
import { IsNull, Repository } from "typeorm";
import { ConfigService } from "@nestjs/config";
import { ArbOpportunity } from "../database/entities/arb-opportunity.entity.js";
import { InjectRepository } from "@nestjs/typeorm";
import { ArbListenerService } from "../notifications/arb-listener.service.js";
import { Subscription } from "rxjs";

@Injectable()
export class BotService implements OnModuleInit, OnModuleDestroy {
  private readonly log = new Logger(BotService.name);
  private readonly client = new Client({ intents: [GatewayIntentBits.Guilds] });
  private sub: Subscription;

  constructor(
    private readonly config: ConfigService,
    private readonly listener: ArbListenerService,
    @InjectRepository(ArbOpportunity) private readonly arbs: Repository<ArbOpportunity>,
  ) {}

  async onModuleInit() {
    const ready = new Promise<void>((resolve) => this.client.once(Events.ClientReady, () => resolve()));
    this.client.on(Events.InteractionCreate, (i) => void this.onInteraction(i));
    await this.registerCommands();
    await this.client.login(this.config.getOrThrow('DISCORD_TOKEN'));
    await ready;

    // subscribe first, then catch up, so nothing falls into the gap (announce() ignores duplicates)
    this.sub = this.listener.arbIds$.subscribe((id) => void this.announce(id));
    for (const arb of await this.arbs.findBy({ notifiedAt: IsNull(), endedAt: IsNull() })) {
      await this.announce(arb.id);
    }
  }

  async onModuleDestroy() {
    this.sub?.unsubscribe();
    await this.client.destroy();
  }

  private async announce(id: string) {
    const claim = await this.arbs.update({ id, notifiedAt: IsNull(), endedAt: IsNull() }, { notifiedAt: new Date() });
    if (!claim.affected) return;

    try {
      const arb = await this.arbs.findOneOrFail({
        where: { id },
        relations: { market: { event: { homeTeam: true, awayTeam: true, competition: true } } },
      });
      const channel = await this.client.channels.fetch(this.config.getOrThrow('DISCORD_CHANNEL_ID'));
      if (!channel?.isSendable()) throw new Error('alert channel is not sendable');

      const roleId = this.config.getOrThrow<string>('DISCORD_ARB_ROLE_ID');
      await channel.send({
        content: `<@&${roleId}>`,
        embeds: [buildArbEmbed(arb)],
        allowedMentions: { roles: [roleId] },
      });
    } catch (err) {
      this.log.error(`announce ${id} failed: ${(err as Error).message}`);
      await this.arbs.update(id, { notifiedAt: null });
    }
  }

  private async registerCommands() {
    const rest = new REST().setToken(this.config.getOrThrow('DISCORD_TOKEN'));
    await rest.put(
      Routes.applicationGuildCommands(this.config.getOrThrow('DISCORD_APP_ID'), this.config.getOrThrow('DISCORD_GUILD_ID')),
      {
        body: [
          new SlashCommandBuilder().setName('subscribe').setDescription('Receive arbitrage event announcements').toJSON(),
          new SlashCommandBuilder().setName('unsubscribe').setDescription('No longer receive event announcements').toJSON(),
        ],
      },
    );
  }

  private async onInteraction(i: Interaction) {
    if (!i.isChatInputCommand() || !i.inCachedGuild()) return;
    const roleId = this.config.getOrThrow<string>('DISCORD_ARB_ROLE_ID');
    try {
      if (i.commandName === 'subscribe') {
        await i.member.roles.add(roleId);
        await i.reply({ content: "You'll be notified of new arbitrage events.", flags: MessageFlags.Ephemeral });
      } else if (i.commandName === 'unsubscribe') {
        await i.member.roles.remove(roleId);
        await i.reply({ content: "You won't be notified of arbitrage events anymore.", flags: MessageFlags.Ephemeral });
      }
    } catch (err) {
      this.log.error(`/${i.commandName} failed: ${(err as Error).message}`);
      await i.reply({ content: 'Could not update your subscription status.', flags: MessageFlags.Ephemeral }).catch(() => undefined);
    }
  }
}
