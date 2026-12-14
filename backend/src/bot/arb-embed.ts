import { EmbedBuilder } from "discord.js";
import { ArbOpportunity } from "../database/entities/arb-opportunity.entity.js";
import { Outcome } from "../scraping/types.js";

const LABEL: Record<Outcome, string> = { home: 'Home', draw: 'Draw', away: 'Away' };

export function buildArbEmbed(arb: ArbOpportunity): EmbedBuilder {
  const { event } = arb.market;
  const totalWager = arb.legs.reduce((sum, l) => sum + l.stake, 0);
  const certainProfit = Math.min(...arb.legs.map((l) => l.stake * l.price)) - totalWager;
  const startTime = Math.floor(event.startTime.getTime() / 1000);

  return new EmbedBuilder()
    .setTitle(`${event.homeTeam.name} v ${event.awayTeam.name}`)
    .setDescription(`${event.competition.name} · starts <t:${startTime}:R>`)
    .setColor(0x2ecc71)
    .addFields(
      arb.legs.map((l) => ({
        name: `${LABEL[l.outcome]} @ ${l.price.toFixed(2)}`,
        value: `${l.url ? `[${l.bookmaker}](${l.url})` : l.bookmaker}\nStake $${l.stake}`,
        inline: true,
      })),
    )
    .addFields({
      name: 'Result',
      value: `$${totalWager} in → guaranteed $${certainProfit.toFixed(2)} profit (${((certainProfit / totalWager) * 100).toFixed(2)}%)`,
    })
    .setFooter({ text: 'To unsubscribe from these notifications, use the /unsubscribe command' })
    .setTimestamp(arb.lastSeen);
}
