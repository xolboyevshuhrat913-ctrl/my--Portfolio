# -*- mode: ruby -*-
# Ikkita Ubuntu 22.04 VM: web1 va web2.
# Ansible har bir VM ICHIGA o'rnatiladi (ansible_local), shuning uchun Windows'da
# Ansible o'rnatish shart emas: faqat Vagrant + VirtualBox kerak.

NODES = {
  "web1" => "192.168.56.11",
  "web2" => "192.168.56.12",
}.freeze

# Jammy'ning standart apt Ansible'i eski (deb822_repository moduli yo'q),
# shuning uchun rasmiy PPA'dan yangisini o'rnatamiz.
INSTALL_ANSIBLE = <<~SHELL
  set -e
  if ! command -v ansible-playbook >/dev/null 2>&1; then
    export DEBIAN_FRONTEND=noninteractive
    apt-get update -qq
    apt-get install -y -qq software-properties-common
    add-apt-repository --yes --update ppa:ansible/ansible
    apt-get install -y -qq ansible
  fi
SHELL

Vagrant.configure("2") do |config|
  config.vm.box = "ubuntu/jammy64"
  config.vm.box_check_update = false

  NODES.each do |name, ip|
    config.vm.define name do |node|
      node.vm.hostname = name
      node.vm.network "forwarded_port", guest: 80, host: 8080 + name[-1].to_i

      node.vm.provider "virtualbox" do |vb|
        vb.name   = "ansible-#{name}"
        vb.memory = 1024
        vb.cpus   = 1
      end

      node.vm.provision "shell", name: "install-ansible", inline: INSTALL_ANSIBLE

      node.vm.provision "ansible_local" do |ansible|
        ansible.install       = false
        ansible.playbook      = "playbooks/site.yml"
        ansible.config_file   = "ansible.cfg"
        ansible.limit         = name
        ansible.groups        = { "webservers" => [name] }
        ansible.extra_vars    = { ansible_connection: "local" }
        # Qo'shimcha parametr: ANSIBLE_ARGS="--tags nginx" vagrant provision
        ansible.raw_arguments = ENV["ANSIBLE_ARGS"].to_s.split
      end
    end
  end
end
