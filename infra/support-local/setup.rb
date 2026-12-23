# Run inside the Chatwoot container after the first admin account exists:
#   docker compose exec -T -e HOOK_URL=... chatwoot-rails bundle exec rails runner /setup/setup.rb
# Creates (once) an API inbox named "WhatsApp" whose outgoing messages go to the n8n webhook,
# adds every agent to it, and prints the ids and the first admin's access token for n8n.
# The launcher writes these lines straight into the n8n .env file; they are never shown.

require 'resolv'
require 'uri'

hook = ENV.fetch('HOOK_URL')
# Docker Desktop also gives host.docker.internal an IPv6 address that containers cannot reach, and Chatwoot
# may send a webhook to either address. The IPv4 address goes in the URL so every reply reaches n8n.
uri = URI(hook)
ipv4 = Resolv.getaddresses(uri.host).find { |a| a.match?(/\A\d{1,3}(\.\d{1,3}){3}\z/) }
uri.host = ipv4 if ipv4
hook = uri.to_s

account = Account.order(:id).first
user = User.order(:id).first
abort('NO_ACCOUNT') unless account && user

inbox = account.inboxes.find_by(name: 'WhatsApp')
unless inbox
  channel = Channel::Api.create!(account: account, webhook_url: hook)
  inbox = Inbox.create!(account: account, name: 'WhatsApp', channel: channel)
end
inbox.channel.update!(webhook_url: hook) if inbox.channel.webhook_url != hook

account.users.each { |u| InboxMember.find_or_create_by!(user: u, inbox: inbox) }

puts "CHATWOOT_ACCOUNT_ID=#{account.id}"
puts "CHATWOOT_WHATSAPP_INBOX_ID=#{inbox.id}"
puts "CHATWOOT_API_TOKEN=#{user.access_token.token}"
