.PHONY: deps up provision check lint verify ssh destroy

VERIFY = cd /vagrant && ANSIBLE_CONFIG=/vagrant/ansible.cfg ansible-playbook -i localhost, -c local -e @inventories/vagrant/group_vars/all.yml playbooks/verify.yml

deps:
	ansible-galaxy collection install -r requirements.yml

up:
	vagrant up

provision:
	vagrant provision

check:
	ansible-playbook playbooks/site.yml --syntax-check

lint:
	ansible-lint playbooks roles

verify:
	vagrant ssh web1 -c "$(VERIFY)"
	vagrant ssh web2 -c "$(VERIFY)"

ssh:
	vagrant ssh web1

destroy:
	vagrant destroy -f
