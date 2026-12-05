import '@servicenow/sdk/global'

declare global {
    namespace Now {
        namespace Internal {
            interface Keys extends KeysRegistry {
                explicit: {
                    bom_json: {
                        table: 'sys_module'
                        id: '1a22c37427cf43ffb8dc07cab6b81ed1'
                    }
                    'hr-leave-approval-group': {
                        table: 'sys_user_group'
                        id: '6462a9cbdba149089dcf6d316597981d'
                    }
                    'hr-leave-approval-group-member-rebekah': {
                        table: 'sys_user_grmember'
                        id: '46e9a9908b6b442999f2021c165ed37e'
                    }
                    'leave-approval-flow': {
                        table: 'sys_hub_flow'
                        id: '96130ee0739644fc81ee5aeb373b2f95'
                    }
                    'leave-dates-on-change-end': {
                        table: 'catalog_script_client'
                        id: '886579b58ec343e3aa2e241f7b03ac29'
                    }
                    'leave-dates-on-change-start': {
                        table: 'catalog_script_client'
                        id: 'b5ff744cdcd0419fb464dd10bfa65471'
                    }
                    'leave-dates-on-submit': {
                        table: 'catalog_script_client'
                        id: '362396c764ee4b448cc6eac671101357'
                    }
                    'leave-flow-ask-approval': {
                        table: 'sys_hub_action_instance_v2'
                        id: '7dcaf59876a9489aabe03b0bc1e8b1e9'
                    }
                    'leave-flow-has-routing-note': {
                        table: 'sys_hub_flow_logic_instance_v2'
                        id: 'b350c00a8b8347e4ae7e6a389bf0b852'
                    }
                    'leave-flow-if-approved': {
                        table: 'sys_hub_flow_logic_instance_v2'
                        id: 'f0052178df9f44b6b4eb304e008a4b75'
                    }
                    'leave-flow-if-rejected': {
                        table: 'sys_hub_flow_logic_instance_v2'
                        id: '317b04cdc4754b52a2a751d30b40ba63'
                    }
                    'leave-flow-post-routing-note': {
                        table: 'sys_hub_action_instance_v2'
                        id: '85f8b568359d41398cd27ed96c49591d'
                    }
                    'leave-flow-set-approved': {
                        table: 'sys_hub_action_instance_v2'
                        id: '6ac4e66b953f47f2adde0c2a0ab09097'
                    }
                    'leave-flow-set-rejected': {
                        table: 'sys_hub_action_instance_v2'
                        id: 'f6c7386732d4402ca2393dc20aacec84'
                    }
                    'leave-request-ajax': {
                        table: 'sys_script_include'
                        id: '4339cda667364370b6e9c407aacbda68'
                    }
                    'leave-request-block-self-approval': {
                        table: 'sys_script'
                        id: 'c22dea3a0a8e4e42912e228f844e6c9a'
                        deleted: true
                    }
                    'leave-request-cancel-approvals': {
                        table: 'sys_script'
                        id: '775adab8b4f640bf904ca923f090a777'
                    }
                    'leave-request-create': {
                        table: 'sys_security_acl'
                        id: '9100d0d95e2b493eb3f5f56b0040a5cd'
                    }
                    'leave-request-created': {
                        table: 'sys_hub_trigger_instance_v2'
                        id: '9fccbcee022245b0937da679f684483f'
                    }
                    'leave-request-guard-update': {
                        table: 'sys_script'
                        id: '5c598e8652ee42ab9c64603ceeadb2b1'
                    }
                    'leave-request-my-requests-filter': {
                        table: 'request_filter'
                        id: 'dbf0de9055f044d6a2b1ee34c5f5aac4'
                    }
                    'leave-request-producer': {
                        table: 'sc_cat_item_producer'
                        id: '8b9e3ab09f5c441c9706dfff29af7496'
                    }
                    'leave-request-read': {
                        table: 'sys_security_acl'
                        id: 'b1c7c7fd38474d8596accff909d1ec8a'
                    }
                    'leave-request-restrict-query': {
                        table: 'sys_script'
                        id: '21a93d6b20f14d3ea19b625d7b24e8b0'
                    }
                    'leave-request-set-defaults': {
                        table: 'sys_script'
                        id: 'ff8a2ce07f4d40c2aba368b8b0d04d04'
                    }
                    'leave-request-ticket-action-withdraw': {
                        table: 'std_ticket_config_action'
                        id: '4b09075841df459bacfe2973d1e5bd7e'
                    }
                    'leave-request-ticket-config': {
                        table: 'ticket_configuration'
                        id: 'd69768adccc244d1b777ffb6a92ed303'
                    }
                    'leave-request-ticket-tab-activity': {
                        table: 'ticket_tab_configuration'
                        id: '00fb4597af694b999628d7141abea196'
                    }
                    'leave-request-ticket-tab-attachments': {
                        table: 'ticket_tab_configuration'
                        id: '4682b832590843dbaafc539206b383d5'
                    }
                    'leave-request-validate': {
                        table: 'sys_script'
                        id: '903b830a7d82430580a4e28d6d96484d'
                    }
                    'leave-request-write': {
                        table: 'sys_security_acl'
                        id: 'b0e3a4b5bad040a7a99ede72d782345b'
                    }
                    package_json: {
                        table: 'sys_module'
                        id: '930eed541375442fae4e2e530c58dc80'
                    }
                    'src_server_approver-routing_ts': {
                        table: 'sys_module'
                        id: '06dc7f1ef7f14016a56eb1501bc60c71'
                    }
                    'src_server_leave-request-access_ts': {
                        table: 'sys_module'
                        id: 'bb967e5696534999963a89d364094897'
                    }
                    'src_server_leave-request-client-check_ts': {
                        table: 'sys_module'
                        id: 'feca2c177b6449b5b3a8180969dde3fd'
                    }
                    'src_server_leave-request-defaults_ts': {
                        table: 'sys_module'
                        id: '729ade80a1fa4f9aa314eabb38181927'
                    }
                    'src_server_leave-request-update-guard_ts': {
                        table: 'sys_module'
                        id: '5b221e6a1b5147618eda1ebf05b68e00'
                    }
                    'src_server_leave-request-validation_ts': {
                        table: 'sys_module'
                        id: '7899e4a0600342e4a793a90114ad7dd2'
                    }
                    'src_server_leave-status_ts': {
                        table: 'sys_module'
                        id: 'd50b9ff3d9594f80abe170a8af967db5'
                    }
                }
                composite: [
                    {
                        table: 'sys_documentation'
                        id: '0a7687e25cf84466821445b8da8a4da1'
                        key: {
                            name: 'x_2336017_leave_request'
                            element: 'assignment_group'
                            language: 'en'
                        }
                    },
                    {
                        table: 'sys_choice'
                        id: '1213f823e79a43479f30c68f1ce93875'
                        key: {
                            name: 'x_2336017_leave_request'
                            element: 'leave_status'
                            value: 'withdrawn'
                            language: 'en'
                            dependent_value: 'NULL'
                        }
                    },
                    {
                        table: 'sys_choice_set'
                        id: '13c4ae47111d472f8832857aa116457a'
                        key: {
                            name: 'x_2336017_leave_request'
                            element: 'leave_type'
                        }
                    },
                    {
                        table: 'sys_choice'
                        id: '151fca90b9f24397bb14227aed2fa5e9'
                        key: {
                            name: 'x_2336017_leave_request'
                            element: 'state'
                            value: '3'
                            language: 'en'
                            dependent_value: 'NULL'
                        }
                    },
                    {
                        table: 'sys_db_object'
                        id: '1c378ceaf0c74e4a86c47d525d58fead'
                        key: {
                            name: 'x_2336017_leave_request'
                        }
                    },
                    {
                        table: 'sys_choice'
                        id: '1e5f3dbea7574136b92b073f0b0412ae'
                        key: {
                            name: 'x_2336017_leave_request'
                            element: 'leave_type'
                            value: 'annual'
                            language: 'en'
                            dependent_value: 'NULL'
                        }
                    },
                    {
                        table: 'sys_dictionary'
                        id: '204d3716a66d4ee7b6805892306b9cf3'
                        key: {
                            name: 'x_2336017_leave_request'
                            element: 'leave_status'
                        }
                    },
                    {
                        table: 'sys_dictionary'
                        id: '2104556344e24792b100fa007d382315'
                        key: {
                            name: 'x_2336017_leave_request'
                            element: 'routing_note'
                        }
                    },
                    {
                        table: 'question_choice'
                        id: '2796e16540fa4a03be3a1aaf3021d116'
                        key: {
                            question: {
                                id: '5388122beae5453796cab0a404defb99'
                                key: {
                                    cat_item: '8b9e3ab09f5c441c9706dfff29af7496'
                                    variable_set: 'NULL'
                                    name: 'req_leave_type'
                                }
                            }
                            value: 'annual'
                        }
                    },
                    {
                        table: 'sys_documentation'
                        id: '2f49a5e03f664954a49b4019c6775b6f'
                        key: {
                            name: 'x_2336017_leave_request'
                            element: 'reason'
                            language: 'en'
                        }
                    },
                    {
                        table: 'sc_cat_item_category'
                        id: '31fd8e5e37f2481ca7ae413b657cf0b4'
                        key: {
                            sc_cat_item: '8b9e3ab09f5c441c9706dfff29af7496'
                            sc_category: 'e15706fc0a0a0aa7007fc21e1ab70c2f'
                        }
                    },
                    {
                        table: 'sys_number'
                        id: '3604cd26f9914eb9a21c605c6f36bdc0'
                        key: {
                            category: 'x_2336017_leave_request'
                            prefix: 'LVE'
                        }
                    },
                    {
                        table: 'sys_dictionary'
                        id: '3904933263cf4f0e99b6202ad5e37928'
                        key: {
                            name: 'x_2336017_leave_request'
                            element: 'start_date'
                        }
                    },
                    {
                        table: 'ua_table_licensing_config'
                        id: '4037d609a3174a59a782b0aeef2a2c74'
                        key: {
                            name: 'x_2336017_leave_request'
                        }
                    },
                    {
                        table: 'item_option_new'
                        id: '40f21db799d94bb485ff4e8e64283abe'
                        key: {
                            cat_item: '8b9e3ab09f5c441c9706dfff29af7496'
                            variable_set: 'NULL'
                            name: 'req_reason'
                        }
                    },
                    {
                        table: 'sys_choice_set'
                        id: '4159c8c645fa4cf7bee8c5583c0d3452'
                        key: {
                            name: 'x_2336017_leave_request'
                            element: 'leave_status'
                        }
                    },
                    {
                        table: 'sys_choice'
                        id: '4dddd2851c3c4bfd89d04f9c3c44c929'
                        key: {
                            name: 'x_2336017_leave_request'
                            element: 'state'
                            value: '7'
                            language: 'en'
                            dependent_value: 'NULL'
                        }
                    },
                    {
                        table: 'sys_dictionary'
                        id: '5302c1570e6c4d63a52ff30ef73c2dc7'
                        key: {
                            name: 'x_2336017_leave_request'
                            element: 'reason'
                        }
                    },
                    {
                        table: 'item_option_new'
                        id: '5388122beae5453796cab0a404defb99'
                        key: {
                            cat_item: '8b9e3ab09f5c441c9706dfff29af7496'
                            variable_set: 'NULL'
                            name: 'req_leave_type'
                        }
                    },
                    {
                        table: 'sys_documentation'
                        id: '5d0b449ec243430a9d6445c001bf0a06'
                        key: {
                            name: 'x_2336017_leave_request'
                            element: 'leave_status'
                            language: 'en'
                        }
                    },
                    {
                        table: 'sys_choice'
                        id: '62600791a2ec45f084cfb9418ba8072c'
                        key: {
                            name: 'x_2336017_leave_request'
                            element: 'leave_type'
                            value: 'sick'
                            language: 'en'
                            dependent_value: 'NULL'
                        }
                    },
                    {
                        table: 'sys_dictionary'
                        id: '68e0259dc42349d49c7a0cbd60c3aa70'
                        key: {
                            name: 'x_2336017_leave_request'
                            element: 'hr_approvers'
                        }
                    },
                    {
                        table: 'sys_dictionary'
                        id: '6cd0bc1a3b4f434a841473745926670a'
                        key: {
                            name: 'x_2336017_leave_request'
                            element: 'end_date'
                        }
                    },
                    {
                        table: 'sys_choice'
                        id: '725f44eedd46456aa7ee519bcd2705d8'
                        key: {
                            name: 'x_2336017_leave_request'
                            element: 'leave_status'
                            value: 'rejected'
                            language: 'en'
                            dependent_value: 'NULL'
                        }
                    },
                    {
                        table: 'question_choice'
                        id: '801f163fc64140fc975b64a6056f8fa8'
                        key: {
                            question: {
                                id: '5388122beae5453796cab0a404defb99'
                                key: {
                                    cat_item: '8b9e3ab09f5c441c9706dfff29af7496'
                                    variable_set: 'NULL'
                                    name: 'req_leave_type'
                                }
                            }
                            value: 'sick'
                        }
                    },
                    {
                        table: 'sys_documentation'
                        id: '8183b071169444b9942b11db4b25d90d'
                        key: {
                            name: 'x_2336017_leave_request'
                            element: 'routing_note'
                            language: 'en'
                        }
                    },
                    {
                        table: 'sys_documentation'
                        id: '8e96eff2efbe4604819ca886175ea2ed'
                        key: {
                            name: 'x_2336017_leave_request'
                            element: 'assigned_to'
                            language: 'en'
                        }
                    },
                    {
                        table: 'item_option_new'
                        id: '93b7ffeb0e514ab98e1464e2bc92df4b'
                        key: {
                            cat_item: '8b9e3ab09f5c441c9706dfff29af7496'
                            variable_set: 'NULL'
                            name: 'req_start_date'
                        }
                    },
                    {
                        table: 'sys_documentation'
                        id: '9e27591d86d741b6a873cd8ac9167e02'
                        key: {
                            name: 'x_2336017_leave_request'
                            element: 'end_date'
                            language: 'en'
                        }
                    },
                    {
                        table: 'sys_choice'
                        id: '9eb008bdf1cb43a0ac3559384e1e435b'
                        key: {
                            name: 'x_2336017_leave_request'
                            element: 'state'
                            value: '1'
                            language: 'en'
                            dependent_value: 'NULL'
                        }
                    },
                    {
                        table: 'sys_documentation'
                        id: '9f3b30e46c57430781f74e583350c88a'
                        key: {
                            name: 'x_2336017_leave_request'
                            element: 'hr_approvers'
                            language: 'en'
                        }
                    },
                    {
                        table: 'question_choice'
                        id: 'a0f51f5b12b14bf3af6d15c90972ed2a'
                        key: {
                            question: {
                                id: '5388122beae5453796cab0a404defb99'
                                key: {
                                    cat_item: '8b9e3ab09f5c441c9706dfff29af7496'
                                    variable_set: 'NULL'
                                    name: 'req_leave_type'
                                }
                            }
                            value: 'personal'
                        }
                    },
                    {
                        table: 'sys_choice_set'
                        id: 'a1bd534da98348e68f9f7548b9ff9cee'
                        key: {
                            name: 'x_2336017_leave_request'
                            element: 'state'
                        }
                    },
                    {
                        table: 'sys_dictionary'
                        id: 'a67e5c9c527b4414a560112b296242bf'
                        key: {
                            name: 'x_2336017_leave_request'
                            element: 'leave_type'
                        }
                    },
                    {
                        table: 'sys_documentation'
                        id: 'af8af36216a8472bb71299a90f387c9f'
                        key: {
                            name: 'x_2336017_leave_request'
                            element: 'start_date'
                            language: 'en'
                        }
                    },
                    {
                        table: 'sys_choice'
                        id: 'c492d3c794c04ca59a1a30b135b6ffde'
                        key: {
                            name: 'x_2336017_leave_request'
                            element: 'state'
                            value: '4'
                            language: 'en'
                            dependent_value: 'NULL'
                        }
                    },
                    {
                        table: 'sys_dictionary'
                        id: 'c87ebebcb45a493cbf2c7c09a4c478d0'
                        key: {
                            name: 'x_2336017_leave_request'
                            element: 'NULL'
                        }
                    },
                    {
                        table: 'sc_cat_item_catalog'
                        id: 'd3d1e5fd55c64f46ab1bbec0ee960a20'
                        key: {
                            sc_cat_item: '8b9e3ab09f5c441c9706dfff29af7496'
                            sc_catalog: 'e0d08b13c3330100c8b837659bba8fb4'
                        }
                    },
                    {
                        table: 'sys_documentation'
                        id: 'd59badfd0db34aa5a0d197f218cb97ac'
                        key: {
                            name: 'x_2336017_leave_request'
                            element: 'NULL'
                            language: 'en'
                        }
                    },
                    {
                        table: 'item_option_new'
                        id: 'd95480ee1bae4d4bb8d50aab5c35c0e7'
                        key: {
                            cat_item: '8b9e3ab09f5c441c9706dfff29af7496'
                            variable_set: 'NULL'
                            name: 'req_end_date'
                        }
                    },
                    {
                        table: 'sys_choice'
                        id: 'e325d7e6a19f4eb78c9f44a136676d98'
                        key: {
                            name: 'x_2336017_leave_request'
                            element: 'leave_status'
                            value: 'approved'
                            language: 'en'
                            dependent_value: 'NULL'
                        }
                    },
                    {
                        table: 'sys_choice'
                        id: 'e3278cc8013e4f459be82a13e4f1afe6'
                        key: {
                            name: 'x_2336017_leave_request'
                            element: 'leave_type'
                            value: 'personal'
                            language: 'en'
                            dependent_value: 'NULL'
                        }
                    },
                    {
                        table: 'sys_documentation'
                        id: 'ef450781a91c44fdaf92f9d924f8cca2'
                        key: {
                            name: 'x_2336017_leave_request'
                            element: 'leave_type'
                            language: 'en'
                        }
                    },
                    {
                        table: 'sys_choice'
                        id: 'fac327ed5cb5493f8fea5256ff8886f9'
                        key: {
                            name: 'x_2336017_leave_request'
                            element: 'leave_status'
                            value: 'pending'
                            language: 'en'
                            dependent_value: 'NULL'
                        }
                    },
                ]
            }
        }
    }
}
