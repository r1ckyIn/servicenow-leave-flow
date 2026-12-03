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
                    package_json: {
                        table: 'sys_module'
                        id: '930eed541375442fae4e2e530c58dc80'
                    }
                }
                composite: [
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
                        table: 'sys_documentation'
                        id: '2f49a5e03f664954a49b4019c6775b6f'
                        key: {
                            name: 'x_2336017_leave_request'
                            element: 'reason'
                            language: 'en'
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
                        table: 'sys_choice_set'
                        id: '4159c8c645fa4cf7bee8c5583c0d3452'
                        key: {
                            name: 'x_2336017_leave_request'
                            element: 'leave_status'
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
                        table: 'sys_documentation'
                        id: '9e27591d86d741b6a873cd8ac9167e02'
                        key: {
                            name: 'x_2336017_leave_request'
                            element: 'end_date'
                            language: 'en'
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
                        table: 'sys_dictionary'
                        id: 'c87ebebcb45a493cbf2c7c09a4c478d0'
                        key: {
                            name: 'x_2336017_leave_request'
                            element: 'NULL'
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
