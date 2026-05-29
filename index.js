const { Client, GatewayIntentBits } = require('discord.js');

const TOKEN = "MTUwOTYxMDQxOTAwNDc3MjM3Mg.GzEE9a.bjzoqzqwrGEjf8na-Y0psMhhNr1HCTeux5gKPs";
const GUILD_ID = "1421641324612026561"; // آيدي السيرفر
const AFK_CHANNEL_ID = "1423289524997328916"; // آيدي روم الـ AFK (حط أنت الرقم)

const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMembers,
        GatewayIntentBits.GuildVoiceStates,
        GatewayIntentBits.GuildModeration
    ]
});

// قاموس لتخزين وقت بدء الميوت لكل عضو
const muteStartTime = new Map();

client.once('ready', () => {
    console.log(`✅ البوت شغال كـ ${client.user.tag}`);
    console.log(`بدء مراقبة الميوت والدفن...`);
    
    // بدء فحص الميوت كل 30 ثانية
    setInterval(checkMutedMembers, 30000);
});

// مراقبة تغيير حالة الميوت في الرومات الصوتية (دفن)
client.on('voiceStateUpdate', (oldState, newState) => {
    const member = newState.member;
    
    // إذا تم كتم العضو (دفن) بواسطة السيرفر
    if (newState.mute && !oldState.mute) {
        muteStartTime.set(member.id, Date.now());
        console.log(`🔇 ${member.user.tag} تم دفنه الآن`);
    }
    // إذا تم إلغاء الدفن
    else if (!newState.mute && oldState.mute) {
        if (muteStartTime.has(member.id)) {
            muteStartTime.delete(member.id);
            console.log(`🔊 ${member.user.tag} تم إلغاء دفنه`);
        }
    }
});

// مراقبة تغيير الـ Timeout (الميوت الكتابي)
client.on('guildMemberUpdate', (oldMember, newMember) => {
    // إذا تم إضافة Timeout
    if (!oldMember.communicationDisabledUntil && newMember.communicationDisabledUntil) {
        muteStartTime.set(newMember.id, Date.now());
        console.log(`⏰ ${newMember.user.tag} تم ميته (Timeout) الآن`);
    }
    // إذا انتهى Timeout
    else if (oldMember.communicationDisabledUntil && !newMember.communicationDisabledUntil) {
        if (muteStartTime.has(newMember.id)) {
            muteStartTime.delete(newMember.id);
            console.log(`✅ ${newMember.user.tag} انتهى الميوت`);
        }
    }
});

// فحص الأعضاء ونقلهم إلى AFK (بدون fetch)
async function checkMutedMembers() {
    try {
        const guild = client.guilds.cache.get(GUILD_ID);
        if (!guild) {
            console.log("❌ السيرفر غير موجود");
            return;
        }

        const afkChannel = guild.channels.cache.get(AFK_CHANNEL_ID);
        if (!afkChannel) {
            console.log("❌ روم AFK غير موجود، تأكد من الآيدي");
            return;
        }

        // نمر على الأعضاء المخزنين في الكاش فقط (اللي تفاعل معهم البوت)
        for (const [memberId, startTime] of muteStartTime) {
            const member = guild.members.cache.get(memberId);
            if (!member) continue;
            
            // حساب المدة المنقضية بالدقائق
            const elapsedMinutes = (Date.now() - startTime) / 1000 / 60;
            
            // إذا مر أكثر من 5 دقائق
            if (elapsedMinutes > 5) {
                // التحقق إذا العضو في روم صوتي
                if (member.voice && member.voice.channel) {
                    // التحقق إذا لسه عنده ميوت أو دفن
                    const hasMute = member.communicationDisabledUntil !== null;
                    const hasVoiceMute = member.voice.mute;
                    
                    if (hasMute || hasVoiceMute) {
                        await member.voice.setChannel(afkChannel, `ميوت/دفن أكثر من 5 دقائق (${elapsedMinutes.toFixed(1)} دقيقة)`);
                        console.log(`🚫 تم نقل ${member.user.tag} إلى AFK بسبب ${hasMute ? 'ميوت' : 'دفن'} طويل`);
                        
                        // بعد النقل، نمسح العضو من القائمة عشان لا ينقل كل مرة
                        muteStartTime.delete(memberId);
                    }
                }
            }
        }
    } catch (error) {
        console.error("خطأ في فحص الميوت:", error);
    }
}

// تشغيل البوت
client.login(TOKEN);