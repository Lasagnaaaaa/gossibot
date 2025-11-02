require('dotenv').config();
const {
  Client,
  GatewayIntentBits,
  Partials,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder
} = require('discord.js');

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.DirectMessages,
    GatewayIntentBits.MessageContent
  ],
  partials: [Partials.Channel, Partials.Message]
});

// Mappa per salvare i gossip in attesa (solo in memoria, non visibile su Discord)
const pending = new Map();

client.once('ready', () => {
  console.log(`✅ Bot attivo come ${client.user.tag}`);
});

client.on('messageCreate', async message => {
  // Solo DM e non messaggi del bot
  if (message.channel.type === 1 && !message.author.bot) {
    const gossip = message.content.trim();
    const attachments = message.attachments.map(a => a.url);

    if (!gossip && attachments.length === 0) {
      return message.reply("❌ Devi scrivere un gossip o allegare almeno un'immagine.");
    }

    const embed = new EmbedBuilder()
      .setTitle("📝 Anteprima gossip")
      .setDescription(gossip || "*Solo immagini*")
      .setColor(0x00AE86);

    const row = new ActionRowBuilder().addComponents(
      new ButtonBuilder()
        .setCustomId('conferma')
        .setLabel('✅ Conferma')
        .setStyle(ButtonStyle.Success),
      new ButtonBuilder()
        .setCustomId('annulla')
        .setLabel('❌ Annulla')
        .setStyle(ButtonStyle.Danger)
    );

    // invio l’anteprima
    const sent = await message.reply({ embeds: [embed], files: attachments, components: [row] });

    // salvo i dati in memoria, legati all’ID del messaggio
    pending.set(sent.id, { gossip, attachments });
  }
});

client.on('interactionCreate', async interaction => {
  if (!interaction.isButton()) return;

  const data = pending.get(interaction.message.id);

  if (!data) {
    return interaction.reply({ content: "❌ Nessun gossip trovato.", ephemeral: true });
  }

  // ✅ Conferma
  if (interaction.customId === 'conferma') {
    const channel = await client.channels.fetch(process.env.GOSSIP_CHANNEL_ID);
    await channel.send({
      content: data.gossip
        ? `📢 **Nuovo gossip anonimo:**\n> ${data.gossip}`
        : "📢 **Nuovo gossip anonimo (solo immagini):**",
      files: data.attachments
    });

    pending.delete(interaction.message.id);

    return interaction.update({
      content: "✅ Gossip pubblicato!",
      embeds: [],
      files: [],
      components: []
    });
  }

  // ❌ Annulla
  if (interaction.customId === 'annulla') {
    pending.delete(interaction.message.id);

    return interaction.update({
      content: "❌ Gossip annullato.",
      embeds: [],
      files: [],
      components: []
    });
  }
});

client.login(process.env.TOKEN);
