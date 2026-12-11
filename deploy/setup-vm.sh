#!/usr/bin/env bash
# One-time setup of a fresh Oracle Cloud Ubuntu VM (ARM or x86). Run on the VM:
#   bash deploy/setup-vm.sh
set -euo pipefail

# Docker Engine + compose plugin
if ! command -v docker >/dev/null; then
  curl -fsSL https://get.docker.com | sudo sh
  sudo usermod -aG docker "$USER"
  echo "Docker installed. Log out and back in so 'docker' works without sudo."
fi

# Oracle's Ubuntu images ship iptables rules that block everything but SSH, even after the
# cloud firewall (security list) is opened. Allow HTTP/HTTPS and keep the rules across reboots.
for port in 80 443; do
  sudo iptables -C INPUT -p tcp --dport "$port" -j ACCEPT 2>/dev/null \
    || sudo iptables -I INPUT 6 -m state --state NEW -p tcp --dport "$port" -j ACCEPT
done
sudo iptables -C INPUT -p udp --dport 443 -j ACCEPT 2>/dev/null \
  || sudo iptables -I INPUT 6 -p udp --dport 443 -j ACCEPT
sudo apt-get install -y netfilter-persistent iptables-persistent
sudo netfilter-persistent save

# Swap helps on the 1 GB micro shapes; harmless on the bigger ARM shape
if ! swapon --show | grep -q /swapfile; then
  sudo fallocate -l 2G /swapfile && sudo chmod 600 /swapfile
  sudo mkswap /swapfile && sudo swapon /swapfile
  echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
fi

echo "Done. Next: cp deploy/.env.example deploy/.env, fill it in, then bash deploy/deploy.sh"
